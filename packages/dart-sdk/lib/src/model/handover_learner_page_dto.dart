//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/handover_learner_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'handover_learner_page_dto.g.dart';

/// HandoverLearnerPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class HandoverLearnerPageDto
    implements Built<HandoverLearnerPageDto, HandoverLearnerPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  HandoverLearnerPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<HandoverLearnerDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  HandoverLearnerPageDto._();

  factory HandoverLearnerPageDto(
          [void updates(HandoverLearnerPageDtoBuilder b)]) =
      _$HandoverLearnerPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HandoverLearnerPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HandoverLearnerPageDto> get serializer =>
      _$HandoverLearnerPageDtoSerializer();
}

class _$HandoverLearnerPageDtoSerializer
    implements PrimitiveSerializer<HandoverLearnerPageDto> {
  @override
  final Iterable<Type> types = const [
    HandoverLearnerPageDto,
    _$HandoverLearnerPageDto
  ];

  @override
  final String wireName = r'HandoverLearnerPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HandoverLearnerPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(HandoverLearnerPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(HandoverLearnerDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    HandoverLearnerPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required HandoverLearnerPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(HandoverLearnerPageDtoPaginationEnum),
          ) as HandoverLearnerPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(HandoverLearnerDto)]),
          ) as BuiltList<HandoverLearnerDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HandoverLearnerPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HandoverLearnerPageDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class HandoverLearnerPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const HandoverLearnerPageDtoPaginationEnum LIVE_KEYSET =
      _$handoverLearnerPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<HandoverLearnerPageDtoPaginationEnum> get serializer =>
      _$handoverLearnerPageDtoPaginationEnumSerializer;

  const HandoverLearnerPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<HandoverLearnerPageDtoPaginationEnum> get values =>
      _$handoverLearnerPageDtoPaginationEnumValues;
  static HandoverLearnerPageDtoPaginationEnum valueOf(String name) =>
      _$handoverLearnerPageDtoPaginationEnumValueOf(name);
}

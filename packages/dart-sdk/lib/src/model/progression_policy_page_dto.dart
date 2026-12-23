//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/progression_policy_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'progression_policy_page_dto.g.dart';

/// ProgressionPolicyPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
/// * [complete] - True when no further page exists
@BuiltValue()
abstract class ProgressionPolicyPageDto
    implements
        Built<ProgressionPolicyPageDto, ProgressionPolicyPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ProgressionPolicyPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ProgressionPolicyViewDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  num? get nextCursor;

  /// True when no further page exists
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  ProgressionPolicyPageDto._();

  factory ProgressionPolicyPageDto(
          [void updates(ProgressionPolicyPageDtoBuilder b)]) =
      _$ProgressionPolicyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgressionPolicyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgressionPolicyPageDto> get serializer =>
      _$ProgressionPolicyPageDtoSerializer();
}

class _$ProgressionPolicyPageDtoSerializer
    implements PrimitiveSerializer<ProgressionPolicyPageDto> {
  @override
  final Iterable<Type> types = const [
    ProgressionPolicyPageDto,
    _$ProgressionPolicyPageDto
  ];

  @override
  final String wireName = r'ProgressionPolicyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgressionPolicyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ProgressionPolicyPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(ProgressionPolicyViewDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(num),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgressionPolicyPageDto object, {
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
    required ProgressionPolicyPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ProgressionPolicyPageDtoPaginationEnum),
          ) as ProgressionPolicyPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ProgressionPolicyViewDto)]),
          ) as BuiltList<ProgressionPolicyViewDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgressionPolicyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgressionPolicyPageDtoBuilder();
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

class ProgressionPolicyPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ProgressionPolicyPageDtoPaginationEnum LIVE_KEYSET =
      _$progressionPolicyPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ProgressionPolicyPageDtoPaginationEnum> get serializer =>
      _$progressionPolicyPageDtoPaginationEnumSerializer;

  const ProgressionPolicyPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<ProgressionPolicyPageDtoPaginationEnum> get values =>
      _$progressionPolicyPageDtoPaginationEnumValues;
  static ProgressionPolicyPageDtoPaginationEnum valueOf(String name) =>
      _$progressionPolicyPageDtoPaginationEnumValueOf(name);
}

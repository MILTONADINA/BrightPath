//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/handover_authority_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'handover_authority_page_dto.g.dart';

/// HandoverAuthorityPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class HandoverAuthorityPageDto
    implements
        Built<HandoverAuthorityPageDto, HandoverAuthorityPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  HandoverAuthorityPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<HandoverAuthorityDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  HandoverAuthorityPageDto._();

  factory HandoverAuthorityPageDto(
          [void updates(HandoverAuthorityPageDtoBuilder b)]) =
      _$HandoverAuthorityPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HandoverAuthorityPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HandoverAuthorityPageDto> get serializer =>
      _$HandoverAuthorityPageDtoSerializer();
}

class _$HandoverAuthorityPageDtoSerializer
    implements PrimitiveSerializer<HandoverAuthorityPageDto> {
  @override
  final Iterable<Type> types = const [
    HandoverAuthorityPageDto,
    _$HandoverAuthorityPageDto
  ];

  @override
  final String wireName = r'HandoverAuthorityPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HandoverAuthorityPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(HandoverAuthorityPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(HandoverAuthorityDto)]),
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
    HandoverAuthorityPageDto object, {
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
    required HandoverAuthorityPageDtoBuilder result,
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
                const FullType(HandoverAuthorityPageDtoPaginationEnum),
          ) as HandoverAuthorityPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(HandoverAuthorityDto)]),
          ) as BuiltList<HandoverAuthorityDto>;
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
  HandoverAuthorityPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HandoverAuthorityPageDtoBuilder();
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

class HandoverAuthorityPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const HandoverAuthorityPageDtoPaginationEnum LIVE_KEYSET =
      _$handoverAuthorityPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<HandoverAuthorityPageDtoPaginationEnum> get serializer =>
      _$handoverAuthorityPageDtoPaginationEnumSerializer;

  const HandoverAuthorityPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<HandoverAuthorityPageDtoPaginationEnum> get values =>
      _$handoverAuthorityPageDtoPaginationEnumValues;
  static HandoverAuthorityPageDtoPaginationEnum valueOf(String name) =>
      _$handoverAuthorityPageDtoPaginationEnumValueOf(name);
}

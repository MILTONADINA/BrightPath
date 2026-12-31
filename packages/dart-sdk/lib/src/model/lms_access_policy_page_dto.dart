//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_access_policy_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_access_policy_page_dto.g.dart';

/// LmsAccessPolicyPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class LmsAccessPolicyPageDto
    implements Built<LmsAccessPolicyPageDto, LmsAccessPolicyPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LmsAccessPolicyPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsAccessPolicyViewDto> get items;

  @BuiltValueField(wireName: r'nextAfter')
  num? get nextAfter;

  LmsAccessPolicyPageDto._();

  factory LmsAccessPolicyPageDto(
          [void updates(LmsAccessPolicyPageDtoBuilder b)]) =
      _$LmsAccessPolicyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAccessPolicyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAccessPolicyPageDto> get serializer =>
      _$LmsAccessPolicyPageDtoSerializer();
}

class _$LmsAccessPolicyPageDtoSerializer
    implements PrimitiveSerializer<LmsAccessPolicyPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAccessPolicyPageDto,
    _$LmsAccessPolicyPageDto
  ];

  @override
  final String wireName = r'LmsAccessPolicyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAccessPolicyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsAccessPolicyPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsAccessPolicyViewDto)]),
    );
    yield r'nextAfter';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAccessPolicyPageDto object, {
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
    required LmsAccessPolicyPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsAccessPolicyPageDtoPaginationEnum),
          ) as LmsAccessPolicyPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsAccessPolicyViewDto)]),
          ) as BuiltList<LmsAccessPolicyViewDto>;
          result.items.replace(valueDes);
          break;
        case r'nextAfter':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAccessPolicyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAccessPolicyPageDtoBuilder();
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

class LmsAccessPolicyPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsAccessPolicyPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsAccessPolicyPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsAccessPolicyPageDtoPaginationEnum> get serializer =>
      _$lmsAccessPolicyPageDtoPaginationEnumSerializer;

  const LmsAccessPolicyPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsAccessPolicyPageDtoPaginationEnum> get values =>
      _$lmsAccessPolicyPageDtoPaginationEnumValues;
  static LmsAccessPolicyPageDtoPaginationEnum valueOf(String name) =>
      _$lmsAccessPolicyPageDtoPaginationEnumValueOf(name);
}

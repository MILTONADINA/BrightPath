//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_discussion_policy_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_policy_page_dto.g.dart';

/// LmsDiscussionPolicyPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class LmsDiscussionPolicyPageDto
    implements
        Built<LmsDiscussionPolicyPageDto, LmsDiscussionPolicyPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LmsDiscussionPolicyPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsDiscussionPolicyViewDto> get items;

  @BuiltValueField(wireName: r'nextAfter')
  num? get nextAfter;

  LmsDiscussionPolicyPageDto._();

  factory LmsDiscussionPolicyPageDto(
          [void updates(LmsDiscussionPolicyPageDtoBuilder b)]) =
      _$LmsDiscussionPolicyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionPolicyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionPolicyPageDto> get serializer =>
      _$LmsDiscussionPolicyPageDtoSerializer();
}

class _$LmsDiscussionPolicyPageDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionPolicyPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionPolicyPageDto,
    _$LmsDiscussionPolicyPageDto
  ];

  @override
  final String wireName = r'LmsDiscussionPolicyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionPolicyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsDiscussionPolicyPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsDiscussionPolicyViewDto)]),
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
    LmsDiscussionPolicyPageDto object, {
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
    required LmsDiscussionPolicyPageDtoBuilder result,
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
                const FullType(LmsDiscussionPolicyPageDtoPaginationEnum),
          ) as LmsDiscussionPolicyPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(LmsDiscussionPolicyViewDto)]),
          ) as BuiltList<LmsDiscussionPolicyViewDto>;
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
  LmsDiscussionPolicyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionPolicyPageDtoBuilder();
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

class LmsDiscussionPolicyPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsDiscussionPolicyPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsDiscussionPolicyPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsDiscussionPolicyPageDtoPaginationEnum> get serializer =>
      _$lmsDiscussionPolicyPageDtoPaginationEnumSerializer;

  const LmsDiscussionPolicyPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsDiscussionPolicyPageDtoPaginationEnum> get values =>
      _$lmsDiscussionPolicyPageDtoPaginationEnumValues;
  static LmsDiscussionPolicyPageDtoPaginationEnum valueOf(String name) =>
      _$lmsDiscussionPolicyPageDtoPaginationEnumValueOf(name);
}

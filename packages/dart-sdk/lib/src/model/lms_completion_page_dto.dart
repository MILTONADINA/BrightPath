//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_completion_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_completion_page_dto.g.dart';

/// LmsCompletionPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class LmsCompletionPageDto
    implements Built<LmsCompletionPageDto, LmsCompletionPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LmsCompletionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsCompletionViewDto> get items;

  @BuiltValueField(wireName: r'nextAfter')
  num? get nextAfter;

  LmsCompletionPageDto._();

  factory LmsCompletionPageDto([void updates(LmsCompletionPageDtoBuilder b)]) =
      _$LmsCompletionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsCompletionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsCompletionPageDto> get serializer =>
      _$LmsCompletionPageDtoSerializer();
}

class _$LmsCompletionPageDtoSerializer
    implements PrimitiveSerializer<LmsCompletionPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsCompletionPageDto,
    _$LmsCompletionPageDto
  ];

  @override
  final String wireName = r'LmsCompletionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsCompletionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsCompletionPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsCompletionViewDto)]),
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
    LmsCompletionPageDto object, {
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
    required LmsCompletionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsCompletionPageDtoPaginationEnum),
          ) as LmsCompletionPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsCompletionViewDto)]),
          ) as BuiltList<LmsCompletionViewDto>;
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
  LmsCompletionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsCompletionPageDtoBuilder();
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

class LmsCompletionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsCompletionPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsCompletionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsCompletionPageDtoPaginationEnum> get serializer =>
      _$lmsCompletionPageDtoPaginationEnumSerializer;

  const LmsCompletionPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsCompletionPageDtoPaginationEnum> get values =>
      _$lmsCompletionPageDtoPaginationEnumValues;
  static LmsCompletionPageDtoPaginationEnum valueOf(String name) =>
      _$lmsCompletionPageDtoPaginationEnumValueOf(name);
}

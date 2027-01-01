//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/guardian_review_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_review_page_dto.g.dart';

/// GuardianReviewPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextCursor]
/// * [complete]
@BuiltValue()
abstract class GuardianReviewPageDto
    implements Built<GuardianReviewPageDto, GuardianReviewPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<GuardianReviewItemDto> get items;

  @BuiltValueField(wireName: r'pagination')
  GuardianReviewPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  GuardianReviewPageDto._();

  factory GuardianReviewPageDto(
      [void updates(GuardianReviewPageDtoBuilder b)]) = _$GuardianReviewPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianReviewPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianReviewPageDto> get serializer =>
      _$GuardianReviewPageDtoSerializer();
}

class _$GuardianReviewPageDtoSerializer
    implements PrimitiveSerializer<GuardianReviewPageDto> {
  @override
  final Iterable<Type> types = const [
    GuardianReviewPageDto,
    _$GuardianReviewPageDto
  ];

  @override
  final String wireName = r'GuardianReviewPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianReviewPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(GuardianReviewItemDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(GuardianReviewPageDtoPaginationEnum),
    );
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianReviewPageDto object, {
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
    required GuardianReviewPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GuardianReviewItemDto)]),
          ) as BuiltList<GuardianReviewItemDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GuardianReviewPageDtoPaginationEnum),
          ) as GuardianReviewPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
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
  GuardianReviewPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianReviewPageDtoBuilder();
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

class GuardianReviewPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const GuardianReviewPageDtoPaginationEnum LIVE_KEYSET =
      _$guardianReviewPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<GuardianReviewPageDtoPaginationEnum> get serializer =>
      _$guardianReviewPageDtoPaginationEnumSerializer;

  const GuardianReviewPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<GuardianReviewPageDtoPaginationEnum> get values =>
      _$guardianReviewPageDtoPaginationEnumValues;
  static GuardianReviewPageDtoPaginationEnum valueOf(String name) =>
      _$guardianReviewPageDtoPaginationEnumValueOf(name);
}

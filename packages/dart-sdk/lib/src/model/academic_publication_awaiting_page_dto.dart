//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_awaiting_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_awaiting_page_dto.g.dart';

/// AcademicPublicationAwaitingPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextCursor]
@BuiltValue()
abstract class AcademicPublicationAwaitingPageDto
    implements
        Built<AcademicPublicationAwaitingPageDto,
            AcademicPublicationAwaitingPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicPublicationAwaitingItemDto> get items;

  @BuiltValueField(wireName: r'pagination')
  AcademicPublicationAwaitingPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicPublicationAwaitingPageDto._();

  factory AcademicPublicationAwaitingPageDto(
          [void updates(AcademicPublicationAwaitingPageDtoBuilder b)]) =
      _$AcademicPublicationAwaitingPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationAwaitingPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationAwaitingPageDto> get serializer =>
      _$AcademicPublicationAwaitingPageDtoSerializer();
}

class _$AcademicPublicationAwaitingPageDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationAwaitingPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationAwaitingPageDto,
    _$AcademicPublicationAwaitingPageDto
  ];

  @override
  final String wireName = r'AcademicPublicationAwaitingPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationAwaitingPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(AcademicPublicationAwaitingItemDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(AcademicPublicationAwaitingPageDtoPaginationEnum),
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
    AcademicPublicationAwaitingPageDto object, {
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
    required AcademicPublicationAwaitingPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AcademicPublicationAwaitingItemDto)]),
          ) as BuiltList<AcademicPublicationAwaitingItemDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                AcademicPublicationAwaitingPageDtoPaginationEnum),
          ) as AcademicPublicationAwaitingPageDtoPaginationEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationAwaitingPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationAwaitingPageDtoBuilder();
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

class AcademicPublicationAwaitingPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicPublicationAwaitingPageDtoPaginationEnum LIVE_KEYSET =
      _$academicPublicationAwaitingPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicPublicationAwaitingPageDtoPaginationEnum>
      get serializer =>
          _$academicPublicationAwaitingPageDtoPaginationEnumSerializer;

  const AcademicPublicationAwaitingPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<AcademicPublicationAwaitingPageDtoPaginationEnum>
      get values => _$academicPublicationAwaitingPageDtoPaginationEnumValues;
  static AcademicPublicationAwaitingPageDtoPaginationEnum valueOf(
          String name) =>
      _$academicPublicationAwaitingPageDtoPaginationEnumValueOf(name);
}

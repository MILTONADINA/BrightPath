//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_publication_published_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_published_page_dto.g.dart';

/// AcademicPublicationPublishedPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextCursor] - Last learner id of this page; null on the last page
@BuiltValue()
abstract class AcademicPublicationPublishedPageDto
    implements
        Built<
          AcademicPublicationPublishedPageDto,
          AcademicPublicationPublishedPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicPublicationPublishedItemDto> get items;

  @BuiltValueField(wireName: r'pagination')
  AcademicPublicationPublishedPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  /// Last learner id of this page; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicPublicationPublishedPageDto._();

  factory AcademicPublicationPublishedPageDto([
    void updates(AcademicPublicationPublishedPageDtoBuilder b),
  ]) = _$AcademicPublicationPublishedPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationPublishedPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationPublishedPageDto> get serializer =>
      _$AcademicPublicationPublishedPageDtoSerializer();
}

class _$AcademicPublicationPublishedPageDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationPublishedPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationPublishedPageDto,
    _$AcademicPublicationPublishedPageDto,
  ];

  @override
  final String wireName = r'AcademicPublicationPublishedPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationPublishedPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationPublishedItemDto),
      ]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
        AcademicPublicationPublishedPageDtoPaginationEnum,
      ),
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
    AcademicPublicationPublishedPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AcademicPublicationPublishedPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationPublishedItemDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationPublishedItemDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicPublicationPublishedPageDtoPaginationEnum,
                    ),
                  )
                  as AcademicPublicationPublishedPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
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
  AcademicPublicationPublishedPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationPublishedPageDtoBuilder();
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

class AcademicPublicationPublishedPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicPublicationPublishedPageDtoPaginationEnum LIVE_KEYSET =
      _$academicPublicationPublishedPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicPublicationPublishedPageDtoPaginationEnum>
  get serializer =>
      _$academicPublicationPublishedPageDtoPaginationEnumSerializer;

  const AcademicPublicationPublishedPageDtoPaginationEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationPublishedPageDtoPaginationEnum>
  get values => _$academicPublicationPublishedPageDtoPaginationEnumValues;
  static AcademicPublicationPublishedPageDtoPaginationEnum valueOf(
    String name,
  ) => _$academicPublicationPublishedPageDtoPaginationEnumValueOf(name);
}

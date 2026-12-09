//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_review_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_history_page_dto.g.dart';

/// AcademicPublicationHistoryPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextBeforeVersion] - Send as before_version for the next page; null on the last
@BuiltValue()
abstract class AcademicPublicationHistoryPageDto
    implements
        Built<
          AcademicPublicationHistoryPageDto,
          AcademicPublicationHistoryPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicPublicationReviewVersionDto> get items;

  @BuiltValueField(wireName: r'pagination')
  AcademicPublicationHistoryPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  /// Send as before_version for the next page; null on the last
  @BuiltValueField(wireName: r'next_before_version')
  int? get nextBeforeVersion;

  AcademicPublicationHistoryPageDto._();

  factory AcademicPublicationHistoryPageDto([
    void updates(AcademicPublicationHistoryPageDtoBuilder b),
  ]) = _$AcademicPublicationHistoryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationHistoryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationHistoryPageDto> get serializer =>
      _$AcademicPublicationHistoryPageDtoSerializer();
}

class _$AcademicPublicationHistoryPageDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationHistoryPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationHistoryPageDto,
    _$AcademicPublicationHistoryPageDto,
  ];

  @override
  final String wireName = r'AcademicPublicationHistoryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationHistoryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationReviewVersionDto),
      ]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
        AcademicPublicationHistoryPageDtoPaginationEnum,
      ),
    );
    yield r'next_before_version';
    yield object.nextBeforeVersion == null
        ? null
        : serializers.serialize(
            object.nextBeforeVersion,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationHistoryPageDto object, {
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
    required AcademicPublicationHistoryPageDtoBuilder result,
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
                      FullType(AcademicPublicationReviewVersionDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationReviewVersionDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicPublicationHistoryPageDtoPaginationEnum,
                    ),
                  )
                  as AcademicPublicationHistoryPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_before_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.nextBeforeVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationHistoryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationHistoryPageDtoBuilder();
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

class AcademicPublicationHistoryPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const AcademicPublicationHistoryPageDtoPaginationEnum LIVE_KEYSET =
      _$academicPublicationHistoryPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<AcademicPublicationHistoryPageDtoPaginationEnum>
  get serializer => _$academicPublicationHistoryPageDtoPaginationEnumSerializer;

  const AcademicPublicationHistoryPageDtoPaginationEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationHistoryPageDtoPaginationEnum> get values =>
      _$academicPublicationHistoryPageDtoPaginationEnumValues;
  static AcademicPublicationHistoryPageDtoPaginationEnum valueOf(String name) =>
      _$academicPublicationHistoryPageDtoPaginationEnumValueOf(name);
}

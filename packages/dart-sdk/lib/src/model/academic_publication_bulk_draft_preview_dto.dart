//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_bulk_draft_entry_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_bulk_draft_preview_dto.g.dart';

/// AcademicPublicationBulkDraftPreviewDto
///
/// Properties:
/// * [entries]
@BuiltValue()
abstract class AcademicPublicationBulkDraftPreviewDto
    implements
        Built<
          AcademicPublicationBulkDraftPreviewDto,
          AcademicPublicationBulkDraftPreviewDtoBuilder
        > {
  @BuiltValueField(wireName: r'entries')
  BuiltList<AcademicPublicationBulkDraftEntryDto> get entries;

  AcademicPublicationBulkDraftPreviewDto._();

  factory AcademicPublicationBulkDraftPreviewDto([
    void updates(AcademicPublicationBulkDraftPreviewDtoBuilder b),
  ]) = _$AcademicPublicationBulkDraftPreviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationBulkDraftPreviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationBulkDraftPreviewDto> get serializer =>
      _$AcademicPublicationBulkDraftPreviewDtoSerializer();
}

class _$AcademicPublicationBulkDraftPreviewDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationBulkDraftPreviewDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationBulkDraftPreviewDto,
    _$AcademicPublicationBulkDraftPreviewDto,
  ];

  @override
  final String wireName = r'AcademicPublicationBulkDraftPreviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationBulkDraftPreviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationBulkDraftEntryDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationBulkDraftPreviewDto object, {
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
    required AcademicPublicationBulkDraftPreviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationBulkDraftEntryDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationBulkDraftEntryDto>;
          result.entries.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationBulkDraftPreviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationBulkDraftPreviewDtoBuilder();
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

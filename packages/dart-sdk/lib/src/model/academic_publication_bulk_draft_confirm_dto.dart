//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_bulk_draft_entry_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_bulk_draft_confirm_dto.g.dart';

/// AcademicPublicationBulkDraftConfirmDto
///
/// Properties:
/// * [entries]
/// * [intentId]
/// * [previewDigest] - Digest returned by the preview
@BuiltValue()
abstract class AcademicPublicationBulkDraftConfirmDto
    implements
        Built<
          AcademicPublicationBulkDraftConfirmDto,
          AcademicPublicationBulkDraftConfirmDtoBuilder
        > {
  @BuiltValueField(wireName: r'entries')
  BuiltList<AcademicPublicationBulkDraftEntryDto> get entries;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Digest returned by the preview
  @BuiltValueField(wireName: r'preview_digest')
  String get previewDigest;

  AcademicPublicationBulkDraftConfirmDto._();

  factory AcademicPublicationBulkDraftConfirmDto([
    void updates(AcademicPublicationBulkDraftConfirmDtoBuilder b),
  ]) = _$AcademicPublicationBulkDraftConfirmDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationBulkDraftConfirmDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationBulkDraftConfirmDto> get serializer =>
      _$AcademicPublicationBulkDraftConfirmDtoSerializer();
}

class _$AcademicPublicationBulkDraftConfirmDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationBulkDraftConfirmDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationBulkDraftConfirmDto,
    _$AcademicPublicationBulkDraftConfirmDto,
  ];

  @override
  final String wireName = r'AcademicPublicationBulkDraftConfirmDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationBulkDraftConfirmDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationBulkDraftEntryDto),
      ]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'preview_digest';
    yield serializers.serialize(
      object.previewDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationBulkDraftConfirmDto object, {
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
    required AcademicPublicationBulkDraftConfirmDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'preview_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.previewDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationBulkDraftConfirmDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationBulkDraftConfirmDtoBuilder();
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

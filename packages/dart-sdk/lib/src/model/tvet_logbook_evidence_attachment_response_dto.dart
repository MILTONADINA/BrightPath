//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_logbook_evidence_attachment_response_dto.g.dart';

/// TvetLogbookEvidenceAttachmentResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [createdAt]
/// * [intentId]
/// * [purpose]
/// * [entryVersion]
/// * [logbookId]
/// * [storagePath]
/// * [scanState]
/// * [attachedBy]
@BuiltValue()
abstract class TvetLogbookEvidenceAttachmentResponseDto
    implements
        Built<
          TvetLogbookEvidenceAttachmentResponseDto,
          TvetLogbookEvidenceAttachmentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  @BuiltValueField(wireName: r'logbook_id')
  String get logbookId;

  @BuiltValueField(wireName: r'storage_path')
  String get storagePath;

  @BuiltValueField(wireName: r'scan_state')
  String get scanState;

  @BuiltValueField(wireName: r'attached_by')
  String get attachedBy;

  TvetLogbookEvidenceAttachmentResponseDto._();

  factory TvetLogbookEvidenceAttachmentResponseDto([
    void updates(TvetLogbookEvidenceAttachmentResponseDtoBuilder b),
  ]) = _$TvetLogbookEvidenceAttachmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetLogbookEvidenceAttachmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetLogbookEvidenceAttachmentResponseDto> get serializer =>
      _$TvetLogbookEvidenceAttachmentResponseDtoSerializer();
}

class _$TvetLogbookEvidenceAttachmentResponseDtoSerializer
    implements PrimitiveSerializer<TvetLogbookEvidenceAttachmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetLogbookEvidenceAttachmentResponseDto,
    _$TvetLogbookEvidenceAttachmentResponseDto,
  ];

  @override
  final String wireName = r'TvetLogbookEvidenceAttachmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetLogbookEvidenceAttachmentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'logbook_id';
    yield serializers.serialize(
      object.logbookId,
      specifiedType: const FullType(String),
    );
    yield r'storage_path';
    yield serializers.serialize(
      object.storagePath,
      specifiedType: const FullType(String),
    );
    yield r'scan_state';
    yield serializers.serialize(
      object.scanState,
      specifiedType: const FullType(String),
    );
    yield r'attached_by';
    yield serializers.serialize(
      object.attachedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetLogbookEvidenceAttachmentResponseDto object, {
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
    required TvetLogbookEvidenceAttachmentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
          break;
        case r'logbook_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.logbookId = valueDes;
          break;
        case r'storage_path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.storagePath = valueDes;
          break;
        case r'scan_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scanState = valueDes;
          break;
        case r'attached_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attachedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetLogbookEvidenceAttachmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetLogbookEvidenceAttachmentResponseDtoBuilder();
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

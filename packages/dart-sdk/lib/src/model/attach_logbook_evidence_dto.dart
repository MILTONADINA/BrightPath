//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'attach_logbook_evidence_dto.g.dart';

/// AttachLogbookEvidenceDto
///
/// Properties:
/// * [entryVersion] - The entry version the learner read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE
/// * [intentId] - Client intent identity; a retry with the same value returns the stored evidence item
/// * [purpose] - Purpose the file was uploaded for; the item is quarantined and counts toward nothing until released
/// * [storagePath] - Storage path issued to this learner by an unexpired upload intent
@BuiltValue()
abstract class AttachLogbookEvidenceDto
    implements
        Built<AttachLogbookEvidenceDto, AttachLogbookEvidenceDtoBuilder> {
  /// The entry version the learner read; a stale value is refused with PLACEMENT.ENTRY_VERSION.STALE
  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  /// Client intent identity; a retry with the same value returns the stored evidence item
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Purpose the file was uploaded for; the item is quarantined and counts toward nothing until released
  @BuiltValueField(wireName: r'purpose')
  AttachLogbookEvidenceDtoPurposeEnum get purpose;
  // enum purposeEnum {  timestamped_photo,  document,  };

  /// Storage path issued to this learner by an unexpired upload intent
  @BuiltValueField(wireName: r'storage_path')
  String get storagePath;

  AttachLogbookEvidenceDto._();

  factory AttachLogbookEvidenceDto([
    void updates(AttachLogbookEvidenceDtoBuilder b),
  ]) = _$AttachLogbookEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AttachLogbookEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AttachLogbookEvidenceDto> get serializer =>
      _$AttachLogbookEvidenceDtoSerializer();
}

class _$AttachLogbookEvidenceDtoSerializer
    implements PrimitiveSerializer<AttachLogbookEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    AttachLogbookEvidenceDto,
    _$AttachLogbookEvidenceDto,
  ];

  @override
  final String wireName = r'AttachLogbookEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AttachLogbookEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(AttachLogbookEvidenceDtoPurposeEnum),
    );
    yield r'storage_path';
    yield serializers.serialize(
      object.storagePath,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AttachLogbookEvidenceDto object, {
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
    required AttachLogbookEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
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
                    specifiedType: const FullType(
                      AttachLogbookEvidenceDtoPurposeEnum,
                    ),
                  )
                  as AttachLogbookEvidenceDtoPurposeEnum;
          result.purpose = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AttachLogbookEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AttachLogbookEvidenceDtoBuilder();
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

class AttachLogbookEvidenceDtoPurposeEnum extends EnumClass {
  /// Purpose the file was uploaded for; the item is quarantined and counts toward nothing until released
  @BuiltValueEnumConst(wireName: r'timestamped_photo')
  static const AttachLogbookEvidenceDtoPurposeEnum timestampedPhoto =
      _$attachLogbookEvidenceDtoPurposeEnum_timestampedPhoto;

  /// Purpose the file was uploaded for; the item is quarantined and counts toward nothing until released
  @BuiltValueEnumConst(wireName: r'document')
  static const AttachLogbookEvidenceDtoPurposeEnum document =
      _$attachLogbookEvidenceDtoPurposeEnum_document;

  static Serializer<AttachLogbookEvidenceDtoPurposeEnum> get serializer =>
      _$attachLogbookEvidenceDtoPurposeEnumSerializer;

  const AttachLogbookEvidenceDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<AttachLogbookEvidenceDtoPurposeEnum> get values =>
      _$attachLogbookEvidenceDtoPurposeEnumValues;
  static AttachLogbookEvidenceDtoPurposeEnum valueOf(String name) =>
      _$attachLogbookEvidenceDtoPurposeEnumValueOf(name);
}

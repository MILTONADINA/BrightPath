//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_reserve_evidence_item_dto.g.dart';

/// AdmissionsReserveEvidenceItemDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [mimeType] - Declared MIME type; must be an allowed document type
/// * [sizeBytes] - Declared size in bytes
@BuiltValue()
abstract class AdmissionsReserveEvidenceItemDto
    implements
        Built<
          AdmissionsReserveEvidenceItemDto,
          AdmissionsReserveEvidenceItemDtoBuilder
        > {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Declared MIME type; must be an allowed document type
  @BuiltValueField(wireName: r'mime_type')
  String get mimeType;

  /// Declared size in bytes
  @BuiltValueField(wireName: r'size_bytes')
  num get sizeBytes;

  AdmissionsReserveEvidenceItemDto._();

  factory AdmissionsReserveEvidenceItemDto([
    void updates(AdmissionsReserveEvidenceItemDtoBuilder b),
  ]) = _$AdmissionsReserveEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsReserveEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsReserveEvidenceItemDto> get serializer =>
      _$AdmissionsReserveEvidenceItemDtoSerializer();
}

class _$AdmissionsReserveEvidenceItemDtoSerializer
    implements PrimitiveSerializer<AdmissionsReserveEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsReserveEvidenceItemDto,
    _$AdmissionsReserveEvidenceItemDto,
  ];

  @override
  final String wireName = r'AdmissionsReserveEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsReserveEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'mime_type';
    yield serializers.serialize(
      object.mimeType,
      specifiedType: const FullType(String),
    );
    yield r'size_bytes';
    yield serializers.serialize(
      object.sizeBytes,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsReserveEvidenceItemDto object, {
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
    required AdmissionsReserveEvidenceItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'mime_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mimeType = valueDes;
          break;
        case r'size_bytes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sizeBytes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsReserveEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsReserveEvidenceItemDtoBuilder();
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

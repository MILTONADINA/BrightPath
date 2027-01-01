//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_submit_dto.g.dart';

/// AlumniEvidenceSubmitDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One per act and content
/// * [receiptId] - Identity of a verified receipt; no values come from here
@BuiltValue()
abstract class AlumniEvidenceSubmitDto
    implements Built<AlumniEvidenceSubmitDto, AlumniEvidenceSubmitDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One per act and content
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Identity of a verified receipt; no values come from here
  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  AlumniEvidenceSubmitDto._();

  factory AlumniEvidenceSubmitDto(
          [void updates(AlumniEvidenceSubmitDtoBuilder b)]) =
      _$AlumniEvidenceSubmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidenceSubmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidenceSubmitDto> get serializer =>
      _$AlumniEvidenceSubmitDtoSerializer();
}

class _$AlumniEvidenceSubmitDtoSerializer
    implements PrimitiveSerializer<AlumniEvidenceSubmitDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidenceSubmitDto,
    _$AlumniEvidenceSubmitDto
  ];

  @override
  final String wireName = r'AlumniEvidenceSubmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidenceSubmitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEvidenceSubmitDto object, {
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
    required AlumniEvidenceSubmitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'receipt_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEvidenceSubmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidenceSubmitDtoBuilder();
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

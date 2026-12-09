//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_issue_rights_export_capability_dto.g.dart';

/// PrivacyIssueRightsExportCapabilityDto
///
/// Properties:
/// * [intentId]
/// * [requesterRef] - The verified requester the capability is bound to; any other value is refused
@BuiltValue()
abstract class PrivacyIssueRightsExportCapabilityDto
    implements
        Built<
          PrivacyIssueRightsExportCapabilityDto,
          PrivacyIssueRightsExportCapabilityDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The verified requester the capability is bound to; any other value is refused
  @BuiltValueField(wireName: r'requester_ref')
  String get requesterRef;

  PrivacyIssueRightsExportCapabilityDto._();

  factory PrivacyIssueRightsExportCapabilityDto([
    void updates(PrivacyIssueRightsExportCapabilityDtoBuilder b),
  ]) = _$PrivacyIssueRightsExportCapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIssueRightsExportCapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIssueRightsExportCapabilityDto> get serializer =>
      _$PrivacyIssueRightsExportCapabilityDtoSerializer();
}

class _$PrivacyIssueRightsExportCapabilityDtoSerializer
    implements PrimitiveSerializer<PrivacyIssueRightsExportCapabilityDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIssueRightsExportCapabilityDto,
    _$PrivacyIssueRightsExportCapabilityDto,
  ];

  @override
  final String wireName = r'PrivacyIssueRightsExportCapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIssueRightsExportCapabilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'requester_ref';
    yield serializers.serialize(
      object.requesterRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIssueRightsExportCapabilityDto object, {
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
    required PrivacyIssueRightsExportCapabilityDtoBuilder result,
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
        case r'requester_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requesterRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIssueRightsExportCapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIssueRightsExportCapabilityDtoBuilder();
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

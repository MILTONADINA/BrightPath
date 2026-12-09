//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_evidence_request_view.g.dart';

/// AdmissionsEvidenceRequestView
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [policyVersionId]
/// * [purpose]
/// * [deadlinePolicyRef]
/// * [deliveryState]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsEvidenceRequestView
    implements
        Built<
          AdmissionsEvidenceRequestView,
          AdmissionsEvidenceRequestViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'deadline_policy_ref')
  String get deadlinePolicyRef;

  @BuiltValueField(wireName: r'delivery_state')
  String get deliveryState;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsEvidenceRequestView._();

  factory AdmissionsEvidenceRequestView([
    void updates(AdmissionsEvidenceRequestViewBuilder b),
  ]) = _$AdmissionsEvidenceRequestView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsEvidenceRequestViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsEvidenceRequestView> get serializer =>
      _$AdmissionsEvidenceRequestViewSerializer();
}

class _$AdmissionsEvidenceRequestViewSerializer
    implements PrimitiveSerializer<AdmissionsEvidenceRequestView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsEvidenceRequestView,
    _$AdmissionsEvidenceRequestView,
  ];

  @override
  final String wireName = r'AdmissionsEvidenceRequestView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsEvidenceRequestView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'deadline_policy_ref';
    yield serializers.serialize(
      object.deadlinePolicyRef,
      specifiedType: const FullType(String),
    );
    yield r'delivery_state';
    yield serializers.serialize(
      object.deliveryState,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsEvidenceRequestView object, {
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
    required AdmissionsEvidenceRequestViewBuilder result,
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
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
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
        case r'deadline_policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deadlinePolicyRef = valueDes;
          break;
        case r'delivery_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deliveryState = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsEvidenceRequestView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsEvidenceRequestViewBuilder();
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

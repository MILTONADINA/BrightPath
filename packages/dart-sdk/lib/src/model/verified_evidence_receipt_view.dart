//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verified_evidence_receipt_view.g.dart';

/// VerifiedEvidenceReceiptView
///
/// Properties:
/// * [receiptId]
/// * [snapshotAt]
/// * [expiresAt]
/// * [policyVersionRef]
/// * [reason]
/// * [submitted]
@BuiltValue()
abstract class VerifiedEvidenceReceiptView
    implements
        Built<VerifiedEvidenceReceiptView, VerifiedEvidenceReceiptViewBuilder> {
  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'snapshot_at')
  DateTime get snapshotAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'policy_version_ref')
  String get policyVersionRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'submitted')
  bool get submitted;

  VerifiedEvidenceReceiptView._();

  factory VerifiedEvidenceReceiptView(
          [void updates(VerifiedEvidenceReceiptViewBuilder b)]) =
      _$VerifiedEvidenceReceiptView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifiedEvidenceReceiptViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifiedEvidenceReceiptView> get serializer =>
      _$VerifiedEvidenceReceiptViewSerializer();
}

class _$VerifiedEvidenceReceiptViewSerializer
    implements PrimitiveSerializer<VerifiedEvidenceReceiptView> {
  @override
  final Iterable<Type> types = const [
    VerifiedEvidenceReceiptView,
    _$VerifiedEvidenceReceiptView
  ];

  @override
  final String wireName = r'VerifiedEvidenceReceiptView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifiedEvidenceReceiptView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'snapshot_at';
    yield serializers.serialize(
      object.snapshotAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'policy_version_ref';
    yield serializers.serialize(
      object.policyVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'submitted';
    yield serializers.serialize(
      object.submitted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifiedEvidenceReceiptView object, {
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
    required VerifiedEvidenceReceiptViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'receipt_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptId = valueDes;
          break;
        case r'snapshot_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.snapshotAt = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'policy_version_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersionRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'submitted':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.submitted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifiedEvidenceReceiptView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifiedEvidenceReceiptViewBuilder();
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

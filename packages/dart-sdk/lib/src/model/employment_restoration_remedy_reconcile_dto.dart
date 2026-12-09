//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_restoration_remedy_reconcile_dto.g.dart';

/// EmploymentRestorationRemedyReconcileDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same reconciled remedy
/// * [reason] - Why the remedy is reconciled (for example the reference of the separate grant); stored on the remedy only, never logged or audited
@BuiltValue()
abstract class EmploymentRestorationRemedyReconcileDto
    implements
        Built<
          EmploymentRestorationRemedyReconcileDto,
          EmploymentRestorationRemedyReconcileDtoBuilder
        > {
  /// Client-generated intent id; a replay returns the same reconciled remedy
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Why the remedy is reconciled (for example the reference of the separate grant); stored on the remedy only, never logged or audited
  @BuiltValueField(wireName: r'reason')
  String get reason;

  EmploymentRestorationRemedyReconcileDto._();

  factory EmploymentRestorationRemedyReconcileDto([
    void updates(EmploymentRestorationRemedyReconcileDtoBuilder b),
  ]) = _$EmploymentRestorationRemedyReconcileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRestorationRemedyReconcileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRestorationRemedyReconcileDto> get serializer =>
      _$EmploymentRestorationRemedyReconcileDtoSerializer();
}

class _$EmploymentRestorationRemedyReconcileDtoSerializer
    implements PrimitiveSerializer<EmploymentRestorationRemedyReconcileDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRestorationRemedyReconcileDto,
    _$EmploymentRestorationRemedyReconcileDto,
  ];

  @override
  final String wireName = r'EmploymentRestorationRemedyReconcileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRestorationRemedyReconcileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRestorationRemedyReconcileDto object, {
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
    required EmploymentRestorationRemedyReconcileDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentRestorationRemedyReconcileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRestorationRemedyReconcileDtoBuilder();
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

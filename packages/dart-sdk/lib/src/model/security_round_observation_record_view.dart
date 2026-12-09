//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/security_round_observation_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_round_observation_record_view.g.dart';

/// SecurityRoundObservationRecordView
///
/// Properties:
/// * [outcome]
/// * [observation]
@BuiltValue()
abstract class SecurityRoundObservationRecordView
    implements
        Built<
          SecurityRoundObservationRecordView,
          SecurityRoundObservationRecordViewBuilder
        > {
  @BuiltValueField(wireName: r'outcome')
  SecurityRoundObservationRecordViewOutcomeEnum get outcome;
  // enum outcomeEnum {  recorded,  duplicate_reconciled,  };

  @BuiltValueField(wireName: r'observation')
  SecurityRoundObservationView get observation;

  SecurityRoundObservationRecordView._();

  factory SecurityRoundObservationRecordView([
    void updates(SecurityRoundObservationRecordViewBuilder b),
  ]) = _$SecurityRoundObservationRecordView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityRoundObservationRecordViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityRoundObservationRecordView> get serializer =>
      _$SecurityRoundObservationRecordViewSerializer();
}

class _$SecurityRoundObservationRecordViewSerializer
    implements PrimitiveSerializer<SecurityRoundObservationRecordView> {
  @override
  final Iterable<Type> types = const [
    SecurityRoundObservationRecordView,
    _$SecurityRoundObservationRecordView,
  ];

  @override
  final String wireName = r'SecurityRoundObservationRecordView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityRoundObservationRecordView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        SecurityRoundObservationRecordViewOutcomeEnum,
      ),
    );
    yield r'observation';
    yield serializers.serialize(
      object.observation,
      specifiedType: const FullType(SecurityRoundObservationView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityRoundObservationRecordView object, {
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
    required SecurityRoundObservationRecordViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityRoundObservationRecordViewOutcomeEnum,
                    ),
                  )
                  as SecurityRoundObservationRecordViewOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'observation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SecurityRoundObservationView),
                  )
                  as SecurityRoundObservationView;
          result.observation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityRoundObservationRecordView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityRoundObservationRecordViewBuilder();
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

class SecurityRoundObservationRecordViewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'recorded')
  static const SecurityRoundObservationRecordViewOutcomeEnum recorded =
      _$securityRoundObservationRecordViewOutcomeEnum_recorded;
  @BuiltValueEnumConst(wireName: r'duplicate_reconciled')
  static const SecurityRoundObservationRecordViewOutcomeEnum
  duplicateReconciled =
      _$securityRoundObservationRecordViewOutcomeEnum_duplicateReconciled;

  static Serializer<SecurityRoundObservationRecordViewOutcomeEnum>
  get serializer => _$securityRoundObservationRecordViewOutcomeEnumSerializer;

  const SecurityRoundObservationRecordViewOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<SecurityRoundObservationRecordViewOutcomeEnum> get values =>
      _$securityRoundObservationRecordViewOutcomeEnumValues;
  static SecurityRoundObservationRecordViewOutcomeEnum valueOf(String name) =>
      _$securityRoundObservationRecordViewOutcomeEnumValueOf(name);
}

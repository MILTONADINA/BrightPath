//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/medication_safety_check_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_medication_administration_dto.g.dart';

/// RecordMedicationAdministrationDto
///
/// Properties:
/// * [learnerId] - Learner UUID the dose is for
/// * [intentId] - Client intent id for replay
/// * [orderVersion] - Order version the nurse read and is administering
/// * [checks]
@BuiltValue()
abstract class RecordMedicationAdministrationDto
    implements
        Built<
          RecordMedicationAdministrationDto,
          RecordMedicationAdministrationDtoBuilder
        > {
  /// Learner UUID the dose is for
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Client intent id for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Order version the nurse read and is administering
  @BuiltValueField(wireName: r'order_version')
  num get orderVersion;

  @BuiltValueField(wireName: r'checks')
  BuiltList<MedicationSafetyCheckDto> get checks;

  RecordMedicationAdministrationDto._();

  factory RecordMedicationAdministrationDto([
    void updates(RecordMedicationAdministrationDtoBuilder b),
  ]) = _$RecordMedicationAdministrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordMedicationAdministrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordMedicationAdministrationDto> get serializer =>
      _$RecordMedicationAdministrationDtoSerializer();
}

class _$RecordMedicationAdministrationDtoSerializer
    implements PrimitiveSerializer<RecordMedicationAdministrationDto> {
  @override
  final Iterable<Type> types = const [
    RecordMedicationAdministrationDto,
    _$RecordMedicationAdministrationDto,
  ];

  @override
  final String wireName = r'RecordMedicationAdministrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordMedicationAdministrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'order_version';
    yield serializers.serialize(
      object.orderVersion,
      specifiedType: const FullType(num),
    );
    yield r'checks';
    yield serializers.serialize(
      object.checks,
      specifiedType: const FullType(BuiltList, [
        FullType(MedicationSafetyCheckDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordMedicationAdministrationDto object, {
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
    required RecordMedicationAdministrationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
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
        case r'order_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.orderVersion = valueDes;
          break;
        case r'checks':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(MedicationSafetyCheckDto),
                    ]),
                  )
                  as BuiltList<MedicationSafetyCheckDto>;
          result.checks.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordMedicationAdministrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordMedicationAdministrationDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'immunization_record.g.dart';

/// ImmunizationRecord
///
/// Properties:
/// * [vaccine] - Vaccine name
/// * [date] - Date administered (ISO-8601)
/// * [doses] - Number of doses
@BuiltValue()
abstract class ImmunizationRecord
    implements Built<ImmunizationRecord, ImmunizationRecordBuilder> {
  /// Vaccine name
  @BuiltValueField(wireName: r'vaccine')
  String get vaccine;

  /// Date administered (ISO-8601)
  @BuiltValueField(wireName: r'date')
  String get date;

  /// Number of doses
  @BuiltValueField(wireName: r'doses')
  num? get doses;

  ImmunizationRecord._();

  factory ImmunizationRecord([void updates(ImmunizationRecordBuilder b)]) =
      _$ImmunizationRecord;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ImmunizationRecordBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ImmunizationRecord> get serializer =>
      _$ImmunizationRecordSerializer();
}

class _$ImmunizationRecordSerializer
    implements PrimitiveSerializer<ImmunizationRecord> {
  @override
  final Iterable<Type> types = const [ImmunizationRecord, _$ImmunizationRecord];

  @override
  final String wireName = r'ImmunizationRecord';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ImmunizationRecord object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'vaccine';
    yield serializers.serialize(
      object.vaccine,
      specifiedType: const FullType(String),
    );
    yield r'date';
    yield serializers.serialize(
      object.date,
      specifiedType: const FullType(String),
    );
    if (object.doses != null) {
      yield r'doses';
      yield serializers.serialize(
        object.doses,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ImmunizationRecord object, {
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
    required ImmunizationRecordBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'vaccine':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vaccine = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
          break;
        case r'doses':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.doses = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ImmunizationRecord deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ImmunizationRecordBuilder();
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

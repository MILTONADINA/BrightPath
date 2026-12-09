//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_student_dto.g.dart';

/// AssignStudentDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [routeId] - Route ID. Exactly one assignment mode applies: route mode (routeId required, tripId absent) or trip mode (tripId, consentRef and intentId required; routeId, when sent, must still be a UUID).
/// * [stopId] - Stop ID
/// * [tripId] - Assign the learner to this trip: capacity, vehicle records, custody and consent are checked in one serializable transaction.
/// * [consentRef] - Reference to the recorded guardian consent (required with tripId)
/// * [intentId] - Idempotency intent id (required with tripId); a replay returns the first assignment
@BuiltValue()
abstract class AssignStudentDto
    implements Built<AssignStudentDto, AssignStudentDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Route ID. Exactly one assignment mode applies: route mode (routeId required, tripId absent) or trip mode (tripId, consentRef and intentId required; routeId, when sent, must still be a UUID).
  @BuiltValueField(wireName: r'routeId')
  String? get routeId;

  /// Stop ID
  @BuiltValueField(wireName: r'stopId')
  String? get stopId;

  /// Assign the learner to this trip: capacity, vehicle records, custody and consent are checked in one serializable transaction.
  @BuiltValueField(wireName: r'tripId')
  String? get tripId;

  /// Reference to the recorded guardian consent (required with tripId)
  @BuiltValueField(wireName: r'consentRef')
  String? get consentRef;

  /// Idempotency intent id (required with tripId); a replay returns the first assignment
  @BuiltValueField(wireName: r'intentId')
  String? get intentId;

  AssignStudentDto._();

  factory AssignStudentDto([void updates(AssignStudentDtoBuilder b)]) =
      _$AssignStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignStudentDto> get serializer =>
      _$AssignStudentDtoSerializer();
}

class _$AssignStudentDtoSerializer
    implements PrimitiveSerializer<AssignStudentDto> {
  @override
  final Iterable<Type> types = const [AssignStudentDto, _$AssignStudentDto];

  @override
  final String wireName = r'AssignStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignStudentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.routeId != null) {
      yield r'routeId';
      yield serializers.serialize(
        object.routeId,
        specifiedType: const FullType(String),
      );
    }
    if (object.stopId != null) {
      yield r'stopId';
      yield serializers.serialize(
        object.stopId,
        specifiedType: const FullType(String),
      );
    }
    if (object.tripId != null) {
      yield r'tripId';
      yield serializers.serialize(
        object.tripId,
        specifiedType: const FullType(String),
      );
    }
    if (object.consentRef != null) {
      yield r'consentRef';
      yield serializers.serialize(
        object.consentRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.intentId != null) {
      yield r'intentId';
      yield serializers.serialize(
        object.intentId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignStudentDto object, {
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
    required AssignStudentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'routeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeId = valueDes;
          break;
        case r'stopId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stopId = valueDes;
          break;
        case r'tripId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tripId = valueDes;
          break;
        case r'consentRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentRef = valueDes;
          break;
        case r'intentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignStudentDtoBuilder();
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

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
/// * [routeId] - Route ID
/// * [stopId] - Stop ID
/// * [pickupTime] - Pickup time
/// * [dropoffTime] - Dropoff time
@BuiltValue()
abstract class AssignStudentDto implements Built<AssignStudentDto, AssignStudentDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Route ID
  @BuiltValueField(wireName: r'routeId')
  String get routeId;

  /// Stop ID
  @BuiltValueField(wireName: r'stopId')
  String? get stopId;

  /// Pickup time
  @BuiltValueField(wireName: r'pickupTime')
  String? get pickupTime;

  /// Dropoff time
  @BuiltValueField(wireName: r'dropoffTime')
  String? get dropoffTime;

  AssignStudentDto._();

  factory AssignStudentDto([void updates(AssignStudentDtoBuilder b)]) = _$AssignStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignStudentDto> get serializer => _$AssignStudentDtoSerializer();
}

class _$AssignStudentDtoSerializer implements PrimitiveSerializer<AssignStudentDto> {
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
    yield r'routeId';
    yield serializers.serialize(
      object.routeId,
      specifiedType: const FullType(String),
    );
    if (object.stopId != null) {
      yield r'stopId';
      yield serializers.serialize(
        object.stopId,
        specifiedType: const FullType(String),
      );
    }
    if (object.pickupTime != null) {
      yield r'pickupTime';
      yield serializers.serialize(
        object.pickupTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.dropoffTime != null) {
      yield r'dropoffTime';
      yield serializers.serialize(
        object.dropoffTime,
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
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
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
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'routeId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.routeId = valueDes;
          break;
        case r'stopId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.stopId = valueDes;
          break;
        case r'pickupTime':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.pickupTime = valueDes;
          break;
        case r'dropoffTime':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dropoffTime = valueDes;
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


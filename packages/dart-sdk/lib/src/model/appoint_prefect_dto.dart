//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'appoint_prefect_dto.g.dart';

/// AppointPrefectDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [position] - Prefect position title
/// * [appointmentDate] - Appointment date in ISO 8601 format
/// * [term] - Academic term
@BuiltValue()
abstract class AppointPrefectDto implements Built<AppointPrefectDto, AppointPrefectDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Prefect position title
  @BuiltValueField(wireName: r'position')
  String get position;

  /// Appointment date in ISO 8601 format
  @BuiltValueField(wireName: r'appointment_date')
  String? get appointmentDate;

  /// Academic term
  @BuiltValueField(wireName: r'term')
  String? get term;

  AppointPrefectDto._();

  factory AppointPrefectDto([void updates(AppointPrefectDtoBuilder b)]) = _$AppointPrefectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AppointPrefectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AppointPrefectDto> get serializer => _$AppointPrefectDtoSerializer();
}

class _$AppointPrefectDtoSerializer implements PrimitiveSerializer<AppointPrefectDto> {
  @override
  final Iterable<Type> types = const [AppointPrefectDto, _$AppointPrefectDto];

  @override
  final String wireName = r'AppointPrefectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AppointPrefectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'position';
    yield serializers.serialize(
      object.position,
      specifiedType: const FullType(String),
    );
    if (object.appointmentDate != null) {
      yield r'appointment_date';
      yield serializers.serialize(
        object.appointmentDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.term != null) {
      yield r'term';
      yield serializers.serialize(
        object.term,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AppointPrefectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AppointPrefectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'position':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.position = valueDes;
          break;
        case r'appointment_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.appointmentDate = valueDes;
          break;
        case r'term':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.term = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AppointPrefectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AppointPrefectDtoBuilder();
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


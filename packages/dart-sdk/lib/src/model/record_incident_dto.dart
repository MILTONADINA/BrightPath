//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_incident_dto.g.dart';

/// RecordIncidentDto
///
/// Properties:
/// * [id] - Client-generated report id (replay key)
/// * [tripId]
/// * [kind] - Lower-case token
/// * [summary] - Sensitive free text
/// * [studentId]
/// * [capturedAt]
/// * [locationPresent]
/// * [stopLabel]
@BuiltValue()
abstract class RecordIncidentDto
    implements Built<RecordIncidentDto, RecordIncidentDtoBuilder> {
  /// Client-generated report id (replay key)
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'trip_id')
  String get tripId;

  /// Lower-case token
  @BuiltValueField(wireName: r'kind')
  String get kind;

  /// Sensitive free text
  @BuiltValueField(wireName: r'summary')
  String? get summary;

  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  @BuiltValueField(wireName: r'captured_at')
  String get capturedAt;

  @BuiltValueField(wireName: r'location_present')
  bool? get locationPresent;

  @BuiltValueField(wireName: r'stop_label')
  String? get stopLabel;

  RecordIncidentDto._();

  factory RecordIncidentDto([void updates(RecordIncidentDtoBuilder b)]) =
      _$RecordIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordIncidentDto> get serializer =>
      _$RecordIncidentDtoSerializer();
}

class _$RecordIncidentDtoSerializer
    implements PrimitiveSerializer<RecordIncidentDto> {
  @override
  final Iterable<Type> types = const [RecordIncidentDto, _$RecordIncidentDto];

  @override
  final String wireName = r'RecordIncidentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'trip_id';
    yield serializers.serialize(
      object.tripId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    if (object.summary != null) {
      yield r'summary';
      yield serializers.serialize(
        object.summary,
        specifiedType: const FullType(String),
      );
    }
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(String),
    );
    if (object.locationPresent != null) {
      yield r'location_present';
      yield serializers.serialize(
        object.locationPresent,
        specifiedType: const FullType(bool),
      );
    }
    if (object.stopLabel != null) {
      yield r'stop_label';
      yield serializers.serialize(
        object.stopLabel,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordIncidentDto object, {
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
    required RecordIncidentDtoBuilder result,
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
        case r'trip_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tripId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.summary = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capturedAt = valueDes;
          break;
        case r'location_present':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.locationPresent = valueDes;
          break;
        case r'stop_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.stopLabel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordIncidentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordIncidentDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_alighting_dto.g.dart';

/// RecordAlightingDto
///
/// Properties:
/// * [eventId] - Client-generated event id; replaying it returns the recorded event
/// * [studentId]
/// * [capturedAt]
/// * [locationPresent] - Whether a location was captured; coordinates are never sent
/// * [stopLabel] - Coarse stop label only
/// * [outcome] - \"uncertain\" records a handover that could not be confirmed
/// * [recipientRef] - Reference of the recipient on the current handover authority
/// * [verificationRef] - Reference of the recipient verification (ID check, code, ...)
/// * [recipientPhone] - Accepted only to be ignored: a stored phone number never authorizes release
@BuiltValue()
abstract class RecordAlightingDto
    implements Built<RecordAlightingDto, RecordAlightingDtoBuilder> {
  /// Client-generated event id; replaying it returns the recorded event
  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'captured_at')
  String get capturedAt;

  /// Whether a location was captured; coordinates are never sent
  @BuiltValueField(wireName: r'location_present')
  bool? get locationPresent;

  /// Coarse stop label only
  @BuiltValueField(wireName: r'stop_label')
  String? get stopLabel;

  /// \"uncertain\" records a handover that could not be confirmed
  @BuiltValueField(wireName: r'outcome')
  RecordAlightingDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  confirmed,  uncertain,  };

  /// Reference of the recipient on the current handover authority
  @BuiltValueField(wireName: r'recipient_ref')
  String? get recipientRef;

  /// Reference of the recipient verification (ID check, code, ...)
  @BuiltValueField(wireName: r'verification_ref')
  String? get verificationRef;

  /// Accepted only to be ignored: a stored phone number never authorizes release
  @BuiltValueField(wireName: r'recipient_phone')
  String? get recipientPhone;

  RecordAlightingDto._();

  factory RecordAlightingDto([void updates(RecordAlightingDtoBuilder b)]) =
      _$RecordAlightingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordAlightingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordAlightingDto> get serializer =>
      _$RecordAlightingDtoSerializer();
}

class _$RecordAlightingDtoSerializer
    implements PrimitiveSerializer<RecordAlightingDto> {
  @override
  final Iterable<Type> types = const [RecordAlightingDto, _$RecordAlightingDto];

  @override
  final String wireName = r'RecordAlightingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordAlightingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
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
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(RecordAlightingDtoOutcomeEnum),
    );
    if (object.recipientRef != null) {
      yield r'recipient_ref';
      yield serializers.serialize(
        object.recipientRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.verificationRef != null) {
      yield r'verification_ref';
      yield serializers.serialize(
        object.verificationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.recipientPhone != null) {
      yield r'recipient_phone';
      yield serializers.serialize(
        object.recipientPhone,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordAlightingDto object, {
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
    required RecordAlightingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordAlightingDtoOutcomeEnum,
                    ),
                  )
                  as RecordAlightingDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'recipient_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRef = valueDes;
          break;
        case r'verification_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.verificationRef = valueDes;
          break;
        case r'recipient_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientPhone = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordAlightingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordAlightingDtoBuilder();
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

class RecordAlightingDtoOutcomeEnum extends EnumClass {
  /// \"uncertain\" records a handover that could not be confirmed
  @BuiltValueEnumConst(wireName: r'confirmed')
  static const RecordAlightingDtoOutcomeEnum confirmed =
      _$recordAlightingDtoOutcomeEnum_confirmed;

  /// \"uncertain\" records a handover that could not be confirmed
  @BuiltValueEnumConst(wireName: r'uncertain')
  static const RecordAlightingDtoOutcomeEnum uncertain =
      _$recordAlightingDtoOutcomeEnum_uncertain;

  static Serializer<RecordAlightingDtoOutcomeEnum> get serializer =>
      _$recordAlightingDtoOutcomeEnumSerializer;

  const RecordAlightingDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<RecordAlightingDtoOutcomeEnum> get values =>
      _$recordAlightingDtoOutcomeEnumValues;
  static RecordAlightingDtoOutcomeEnum valueOf(String name) =>
      _$recordAlightingDtoOutcomeEnumValueOf(name);
}

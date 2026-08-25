//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_session_dto.g.dart';

/// CreateSessionDto
///
/// Properties:
/// * [sessionDate] - Session date
/// * [startTime] - Start time (HH:mm) → session_time column
/// * [endTime] - End time (HH:mm) → folded into duration_minutes
/// * [location] - Location/venue
/// * [notes] - Session notes → description column
/// * [status] - Status → outcome column
@BuiltValue()
abstract class CreateSessionDto
    implements Built<CreateSessionDto, CreateSessionDtoBuilder> {
  /// Session date
  @BuiltValueField(wireName: r'session_date')
  String get sessionDate;

  /// Start time (HH:mm) → session_time column
  @BuiltValueField(wireName: r'start_time')
  String? get startTime;

  /// End time (HH:mm) → folded into duration_minutes
  @BuiltValueField(wireName: r'end_time')
  String? get endTime;

  /// Location/venue
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Session notes → description column
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Status → outcome column
  @BuiltValueField(wireName: r'status')
  CreateSessionDtoStatusEnum? get status;
  // enum statusEnum {  scheduled,  completed,  cancelled,  };

  CreateSessionDto._();

  factory CreateSessionDto([void updates(CreateSessionDtoBuilder b)]) =
      _$CreateSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSessionDto> get serializer =>
      _$CreateSessionDtoSerializer();
}

class _$CreateSessionDtoSerializer
    implements PrimitiveSerializer<CreateSessionDto> {
  @override
  final Iterable<Type> types = const [CreateSessionDto, _$CreateSessionDto];

  @override
  final String wireName = r'CreateSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'session_date';
    yield serializers.serialize(
      object.sessionDate,
      specifiedType: const FullType(String),
    );
    if (object.startTime != null) {
      yield r'start_time';
      yield serializers.serialize(
        object.startTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.endTime != null) {
      yield r'end_time';
      yield serializers.serialize(
        object.endTime,
        specifiedType: const FullType(String),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CreateSessionDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSessionDto object, {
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
    required CreateSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionDate = valueDes;
          break;
        case r'start_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startTime = valueDes;
          break;
        case r'end_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endTime = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CreateSessionDtoStatusEnum),
                  )
                  as CreateSessionDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSessionDtoBuilder();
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

class CreateSessionDtoStatusEnum extends EnumClass {
  /// Status → outcome column
  @BuiltValueEnumConst(wireName: r'scheduled')
  static const CreateSessionDtoStatusEnum scheduled =
      _$createSessionDtoStatusEnum_scheduled;

  /// Status → outcome column
  @BuiltValueEnumConst(wireName: r'completed')
  static const CreateSessionDtoStatusEnum completed =
      _$createSessionDtoStatusEnum_completed;

  /// Status → outcome column
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const CreateSessionDtoStatusEnum cancelled =
      _$createSessionDtoStatusEnum_cancelled;

  static Serializer<CreateSessionDtoStatusEnum> get serializer =>
      _$createSessionDtoStatusEnumSerializer;

  const CreateSessionDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreateSessionDtoStatusEnum> get values =>
      _$createSessionDtoStatusEnumValues;
  static CreateSessionDtoStatusEnum valueOf(String name) =>
      _$createSessionDtoStatusEnumValueOf(name);
}

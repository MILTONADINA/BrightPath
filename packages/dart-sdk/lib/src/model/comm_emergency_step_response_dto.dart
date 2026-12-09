//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_emergency_step_response_dto.g.dart';

/// CommEmergencyStepResponseDto
///
/// Properties:
/// * [id]
/// * [incidentId]
/// * [seq]
/// * [kind]
/// * [state] - Incident state after this step
/// * [createdAt]
@BuiltValue()
abstract class CommEmergencyStepResponseDto
    implements
        Built<
          CommEmergencyStepResponseDto,
          CommEmergencyStepResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'incident_id')
  String get incidentId;

  @BuiltValueField(wireName: r'seq')
  num get seq;

  @BuiltValueField(wireName: r'kind')
  CommEmergencyStepResponseDtoKindEnum get kind;
  // enum kindEnum {  INITIATE,  CONFIRM,  EXCEPTION,  ESCALATE,  ACKNOWLEDGE,  CANCEL,  CLOSE,  };

  /// Incident state after this step
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  CommEmergencyStepResponseDto._();

  factory CommEmergencyStepResponseDto([
    void updates(CommEmergencyStepResponseDtoBuilder b),
  ]) = _$CommEmergencyStepResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommEmergencyStepResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommEmergencyStepResponseDto> get serializer =>
      _$CommEmergencyStepResponseDtoSerializer();
}

class _$CommEmergencyStepResponseDtoSerializer
    implements PrimitiveSerializer<CommEmergencyStepResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommEmergencyStepResponseDto,
    _$CommEmergencyStepResponseDto,
  ];

  @override
  final String wireName = r'CommEmergencyStepResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommEmergencyStepResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'incident_id';
    yield serializers.serialize(
      object.incidentId,
      specifiedType: const FullType(String),
    );
    yield r'seq';
    yield serializers.serialize(object.seq, specifiedType: const FullType(num));
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CommEmergencyStepResponseDtoKindEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommEmergencyStepResponseDto object, {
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
    required CommEmergencyStepResponseDtoBuilder result,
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
        case r'incident_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentId = valueDes;
          break;
        case r'seq':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.seq = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommEmergencyStepResponseDtoKindEnum,
                    ),
                  )
                  as CommEmergencyStepResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommEmergencyStepResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommEmergencyStepResponseDtoBuilder();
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

class CommEmergencyStepResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'INITIATE')
  static const CommEmergencyStepResponseDtoKindEnum INITIATE =
      _$commEmergencyStepResponseDtoKindEnum_INITIATE;
  @BuiltValueEnumConst(wireName: r'CONFIRM')
  static const CommEmergencyStepResponseDtoKindEnum CONFIRM =
      _$commEmergencyStepResponseDtoKindEnum_CONFIRM;
  @BuiltValueEnumConst(wireName: r'EXCEPTION')
  static const CommEmergencyStepResponseDtoKindEnum EXCEPTION =
      _$commEmergencyStepResponseDtoKindEnum_EXCEPTION;
  @BuiltValueEnumConst(wireName: r'ESCALATE')
  static const CommEmergencyStepResponseDtoKindEnum ESCALATE =
      _$commEmergencyStepResponseDtoKindEnum_ESCALATE;
  @BuiltValueEnumConst(wireName: r'ACKNOWLEDGE')
  static const CommEmergencyStepResponseDtoKindEnum ACKNOWLEDGE =
      _$commEmergencyStepResponseDtoKindEnum_ACKNOWLEDGE;
  @BuiltValueEnumConst(wireName: r'CANCEL')
  static const CommEmergencyStepResponseDtoKindEnum CANCEL =
      _$commEmergencyStepResponseDtoKindEnum_CANCEL;
  @BuiltValueEnumConst(wireName: r'CLOSE')
  static const CommEmergencyStepResponseDtoKindEnum CLOSE =
      _$commEmergencyStepResponseDtoKindEnum_CLOSE;

  static Serializer<CommEmergencyStepResponseDtoKindEnum> get serializer =>
      _$commEmergencyStepResponseDtoKindEnumSerializer;

  const CommEmergencyStepResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<CommEmergencyStepResponseDtoKindEnum> get values =>
      _$commEmergencyStepResponseDtoKindEnumValues;
  static CommEmergencyStepResponseDtoKindEnum valueOf(String name) =>
      _$commEmergencyStepResponseDtoKindEnumValueOf(name);
}

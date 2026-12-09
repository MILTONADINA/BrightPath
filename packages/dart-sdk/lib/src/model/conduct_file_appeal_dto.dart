//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'conduct_file_appeal_dto.g.dart';

/// ConductFileAppealDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay yields one appeal
/// * [channelAvailable] - Whether the appeal channel is available to the learner
/// * [deadlineExceptionId] - Approved late-filing exception id
/// * [channelExceptionId] - Approved accessibility or outage exception id
@BuiltValue()
abstract class ConductFileAppealDto
    implements Built<ConductFileAppealDto, ConductFileAppealDtoBuilder> {
  /// Client-generated intent id; a replay yields one appeal
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Whether the appeal channel is available to the learner
  @BuiltValueField(wireName: r'channel_available')
  bool get channelAvailable;

  /// Approved late-filing exception id
  @BuiltValueField(wireName: r'deadline_exception_id')
  String? get deadlineExceptionId;

  /// Approved accessibility or outage exception id
  @BuiltValueField(wireName: r'channel_exception_id')
  String? get channelExceptionId;

  ConductFileAppealDto._();

  factory ConductFileAppealDto([void updates(ConductFileAppealDtoBuilder b)]) =
      _$ConductFileAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConductFileAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConductFileAppealDto> get serializer =>
      _$ConductFileAppealDtoSerializer();
}

class _$ConductFileAppealDtoSerializer
    implements PrimitiveSerializer<ConductFileAppealDto> {
  @override
  final Iterable<Type> types = const [
    ConductFileAppealDto,
    _$ConductFileAppealDto,
  ];

  @override
  final String wireName = r'ConductFileAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConductFileAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'channel_available';
    yield serializers.serialize(
      object.channelAvailable,
      specifiedType: const FullType(bool),
    );
    if (object.deadlineExceptionId != null) {
      yield r'deadline_exception_id';
      yield serializers.serialize(
        object.deadlineExceptionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.channelExceptionId != null) {
      yield r'channel_exception_id';
      yield serializers.serialize(
        object.channelExceptionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ConductFileAppealDto object, {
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
    required ConductFileAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'channel_available':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.channelAvailable = valueDes;
          break;
        case r'deadline_exception_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deadlineExceptionId = valueDes;
          break;
        case r'channel_exception_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channelExceptionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConductFileAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConductFileAppealDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'terminate_other_sessions_dto.g.dart';

/// TerminateOtherSessionsDto
///
/// Properties:
/// * [currentSessionId] - Current session ID to keep alive
@BuiltValue()
abstract class TerminateOtherSessionsDto
    implements
        Built<TerminateOtherSessionsDto, TerminateOtherSessionsDtoBuilder> {
  /// Current session ID to keep alive
  @BuiltValueField(wireName: r'currentSessionId')
  String get currentSessionId;

  TerminateOtherSessionsDto._();

  factory TerminateOtherSessionsDto([
    void updates(TerminateOtherSessionsDtoBuilder b),
  ]) = _$TerminateOtherSessionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TerminateOtherSessionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TerminateOtherSessionsDto> get serializer =>
      _$TerminateOtherSessionsDtoSerializer();
}

class _$TerminateOtherSessionsDtoSerializer
    implements PrimitiveSerializer<TerminateOtherSessionsDto> {
  @override
  final Iterable<Type> types = const [
    TerminateOtherSessionsDto,
    _$TerminateOtherSessionsDto,
  ];

  @override
  final String wireName = r'TerminateOtherSessionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TerminateOtherSessionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currentSessionId';
    yield serializers.serialize(
      object.currentSessionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TerminateOtherSessionsDto object, {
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
    required TerminateOtherSessionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currentSessionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentSessionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TerminateOtherSessionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TerminateOtherSessionsDtoBuilder();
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

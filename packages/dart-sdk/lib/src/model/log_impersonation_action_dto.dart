//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'log_impersonation_action_dto.g.dart';

/// LogImpersonationActionDto
///
/// Properties:
/// * [action] - Action performed during impersonation
/// * [details] - Additional details about the action
@BuiltValue()
abstract class LogImpersonationActionDto
    implements
        Built<LogImpersonationActionDto, LogImpersonationActionDtoBuilder> {
  /// Action performed during impersonation
  @BuiltValueField(wireName: r'action')
  String get action;

  /// Additional details about the action
  @BuiltValueField(wireName: r'details')
  String? get details;

  LogImpersonationActionDto._();

  factory LogImpersonationActionDto([
    void updates(LogImpersonationActionDtoBuilder b),
  ]) = _$LogImpersonationActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LogImpersonationActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LogImpersonationActionDto> get serializer =>
      _$LogImpersonationActionDtoSerializer();
}

class _$LogImpersonationActionDtoSerializer
    implements PrimitiveSerializer<LogImpersonationActionDto> {
  @override
  final Iterable<Type> types = const [
    LogImpersonationActionDto,
    _$LogImpersonationActionDto,
  ];

  @override
  final String wireName = r'LogImpersonationActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LogImpersonationActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    if (object.details != null) {
      yield r'details';
      yield serializers.serialize(
        object.details,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LogImpersonationActionDto object, {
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
    required LogImpersonationActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.details = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LogImpersonationActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LogImpersonationActionDtoBuilder();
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

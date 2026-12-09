//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'appeal_leave_dto.g.dart';

/// AppealLeaveDto
///
/// Properties:
/// * [reason] - Reason for the appeal
/// * [baseVersion] - Decision version the appellant read; must be current
/// * [intentId] - Client-generated idempotency key for this appeal
@BuiltValue()
abstract class AppealLeaveDto
    implements Built<AppealLeaveDto, AppealLeaveDtoBuilder> {
  /// Reason for the appeal
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Decision version the appellant read; must be current
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Client-generated idempotency key for this appeal
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AppealLeaveDto._();

  factory AppealLeaveDto([void updates(AppealLeaveDtoBuilder b)]) =
      _$AppealLeaveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AppealLeaveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AppealLeaveDto> get serializer =>
      _$AppealLeaveDtoSerializer();
}

class _$AppealLeaveDtoSerializer
    implements PrimitiveSerializer<AppealLeaveDto> {
  @override
  final Iterable<Type> types = const [AppealLeaveDto, _$AppealLeaveDto];

  @override
  final String wireName = r'AppealLeaveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AppealLeaveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AppealLeaveDto object, {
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
    required AppealLeaveDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'intent_id':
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
  AppealLeaveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AppealLeaveDtoBuilder();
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

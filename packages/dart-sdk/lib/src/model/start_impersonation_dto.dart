//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'start_impersonation_dto.g.dart';

/// StartImpersonationDto
///
/// Properties:
/// * [targetUserId] - ID of the user to impersonate
/// * [reason] - Reason for impersonation
@BuiltValue()
abstract class StartImpersonationDto
    implements Built<StartImpersonationDto, StartImpersonationDtoBuilder> {
  /// ID of the user to impersonate
  @BuiltValueField(wireName: r'targetUserId')
  String get targetUserId;

  /// Reason for impersonation
  @BuiltValueField(wireName: r'reason')
  String get reason;

  StartImpersonationDto._();

  factory StartImpersonationDto([
    void updates(StartImpersonationDtoBuilder b),
  ]) = _$StartImpersonationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StartImpersonationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StartImpersonationDto> get serializer =>
      _$StartImpersonationDtoSerializer();
}

class _$StartImpersonationDtoSerializer
    implements PrimitiveSerializer<StartImpersonationDto> {
  @override
  final Iterable<Type> types = const [
    StartImpersonationDto,
    _$StartImpersonationDto,
  ];

  @override
  final String wireName = r'StartImpersonationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StartImpersonationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'targetUserId';
    yield serializers.serialize(
      object.targetUserId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StartImpersonationDto object, {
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
    required StartImpersonationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'targetUserId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetUserId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StartImpersonationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StartImpersonationDtoBuilder();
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

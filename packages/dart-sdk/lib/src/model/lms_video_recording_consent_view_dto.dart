//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_video_recording_consent_view_dto.g.dart';

/// LmsVideoRecordingConsentViewDto
///
/// Properties:
/// * [state]
/// * [authorizationId]
/// * [grantedAt]
/// * [withdrawnAt]
@BuiltValue()
abstract class LmsVideoRecordingConsentViewDto
    implements
        Built<
          LmsVideoRecordingConsentViewDto,
          LmsVideoRecordingConsentViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  LmsVideoRecordingConsentViewDtoStateEnum get state;
  // enum stateEnum {  none,  granted,  withdrawn,  };

  @BuiltValueField(wireName: r'authorization_id')
  String? get authorizationId;

  @BuiltValueField(wireName: r'granted_at')
  DateTime? get grantedAt;

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  LmsVideoRecordingConsentViewDto._();

  factory LmsVideoRecordingConsentViewDto([
    void updates(LmsVideoRecordingConsentViewDtoBuilder b),
  ]) = _$LmsVideoRecordingConsentViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsVideoRecordingConsentViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsVideoRecordingConsentViewDto> get serializer =>
      _$LmsVideoRecordingConsentViewDtoSerializer();
}

class _$LmsVideoRecordingConsentViewDtoSerializer
    implements PrimitiveSerializer<LmsVideoRecordingConsentViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsVideoRecordingConsentViewDto,
    _$LmsVideoRecordingConsentViewDto,
  ];

  @override
  final String wireName = r'LmsVideoRecordingConsentViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsVideoRecordingConsentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(LmsVideoRecordingConsentViewDtoStateEnum),
    );
    yield r'authorization_id';
    yield object.authorizationId == null
        ? null
        : serializers.serialize(
            object.authorizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'granted_at';
    yield object.grantedAt == null
        ? null
        : serializers.serialize(
            object.grantedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'withdrawn_at';
    yield object.withdrawnAt == null
        ? null
        : serializers.serialize(
            object.withdrawnAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsVideoRecordingConsentViewDto object, {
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
    required LmsVideoRecordingConsentViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsVideoRecordingConsentViewDtoStateEnum,
                    ),
                  )
                  as LmsVideoRecordingConsentViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'authorization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.authorizationId = valueDes;
          break;
        case r'granted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.grantedAt = valueDes;
          break;
        case r'withdrawn_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.withdrawnAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsVideoRecordingConsentViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsVideoRecordingConsentViewDtoBuilder();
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

class LmsVideoRecordingConsentViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsVideoRecordingConsentViewDtoStateEnum none =
      _$lmsVideoRecordingConsentViewDtoStateEnum_none;
  @BuiltValueEnumConst(wireName: r'granted')
  static const LmsVideoRecordingConsentViewDtoStateEnum granted =
      _$lmsVideoRecordingConsentViewDtoStateEnum_granted;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const LmsVideoRecordingConsentViewDtoStateEnum withdrawn =
      _$lmsVideoRecordingConsentViewDtoStateEnum_withdrawn;

  static Serializer<LmsVideoRecordingConsentViewDtoStateEnum> get serializer =>
      _$lmsVideoRecordingConsentViewDtoStateEnumSerializer;

  const LmsVideoRecordingConsentViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<LmsVideoRecordingConsentViewDtoStateEnum> get values =>
      _$lmsVideoRecordingConsentViewDtoStateEnumValues;
  static LmsVideoRecordingConsentViewDtoStateEnum valueOf(String name) =>
      _$lmsVideoRecordingConsentViewDtoStateEnumValueOf(name);
}

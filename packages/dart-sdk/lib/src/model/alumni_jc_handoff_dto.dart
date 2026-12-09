//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_handoff_dto.g.dart';

/// AlumniJcHandoffDto
///
/// Properties:
/// * [handoffId]
/// * [token] - Single-use token; null on a replay (the raw token is never stored)
/// * [expiresAt]
/// * [noticeVersion]
/// * [destinationUrl] - Absent on a replay
/// * [replayed]
@BuiltValue()
abstract class AlumniJcHandoffDto
    implements Built<AlumniJcHandoffDto, AlumniJcHandoffDtoBuilder> {
  @BuiltValueField(wireName: r'handoff_id')
  String get handoffId;

  /// Single-use token; null on a replay (the raw token is never stored)
  @BuiltValueField(wireName: r'token')
  String? get token;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'notice_version')
  String get noticeVersion;

  /// Absent on a replay
  @BuiltValueField(wireName: r'destination_url')
  String? get destinationUrl;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AlumniJcHandoffDto._();

  factory AlumniJcHandoffDto([void updates(AlumniJcHandoffDtoBuilder b)]) =
      _$AlumniJcHandoffDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcHandoffDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcHandoffDto> get serializer =>
      _$AlumniJcHandoffDtoSerializer();
}

class _$AlumniJcHandoffDtoSerializer
    implements PrimitiveSerializer<AlumniJcHandoffDto> {
  @override
  final Iterable<Type> types = const [AlumniJcHandoffDto, _$AlumniJcHandoffDto];

  @override
  final String wireName = r'AlumniJcHandoffDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcHandoffDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'handoff_id';
    yield serializers.serialize(
      object.handoffId,
      specifiedType: const FullType(String),
    );
    yield r'token';
    yield object.token == null
        ? null
        : serializers.serialize(
            object.token,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'notice_version';
    yield serializers.serialize(
      object.noticeVersion,
      specifiedType: const FullType(String),
    );
    if (object.destinationUrl != null) {
      yield r'destination_url';
      yield serializers.serialize(
        object.destinationUrl,
        specifiedType: const FullType(String),
      );
    }
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcHandoffDto object, {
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
    required AlumniJcHandoffDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'handoff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handoffId = valueDes;
          break;
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.token = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'notice_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeVersion = valueDes;
          break;
        case r'destination_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationUrl = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcHandoffDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcHandoffDtoBuilder();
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

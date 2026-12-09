//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_endorse_dto.g.dart';

/// LmsForumEndorseDto
///
/// Properties:
/// * [baseVersion] - state_version the caller last read
/// * [reason]
/// * [intentId]
/// * [replyVersion]
@BuiltValue()
abstract class LmsForumEndorseDto
    implements Built<LmsForumEndorseDto, LmsForumEndorseDtoBuilder> {
  /// state_version the caller last read
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reply_version')
  num get replyVersion;

  LmsForumEndorseDto._();

  factory LmsForumEndorseDto([void updates(LmsForumEndorseDtoBuilder b)]) =
      _$LmsForumEndorseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumEndorseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumEndorseDto> get serializer =>
      _$LmsForumEndorseDtoSerializer();
}

class _$LmsForumEndorseDtoSerializer
    implements PrimitiveSerializer<LmsForumEndorseDto> {
  @override
  final Iterable<Type> types = const [LmsForumEndorseDto, _$LmsForumEndorseDto];

  @override
  final String wireName = r'LmsForumEndorseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumEndorseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reply_version';
    yield serializers.serialize(
      object.replyVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumEndorseDto object, {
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
    required LmsForumEndorseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reply_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.replyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumEndorseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumEndorseDtoBuilder();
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

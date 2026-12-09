//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_material_version_dto.g.dart';

/// LmsMaterialVersionDto
///
/// Properties:
/// * [versionNo]
/// * [state]
/// * [actorId]
/// * [actorAuthorityVersion]
/// * [audienceRuleVersion]
/// * [reason]
/// * [createdAt]
@BuiltValue()
abstract class LmsMaterialVersionDto
    implements Built<LmsMaterialVersionDto, LmsMaterialVersionDtoBuilder> {
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'actor_authority_version')
  String get actorAuthorityVersion;

  @BuiltValueField(wireName: r'audience_rule_version')
  num get audienceRuleVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  LmsMaterialVersionDto._();

  factory LmsMaterialVersionDto([
    void updates(LmsMaterialVersionDtoBuilder b),
  ]) = _$LmsMaterialVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMaterialVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMaterialVersionDto> get serializer =>
      _$LmsMaterialVersionDtoSerializer();
}

class _$LmsMaterialVersionDtoSerializer
    implements PrimitiveSerializer<LmsMaterialVersionDto> {
  @override
  final Iterable<Type> types = const [
    LmsMaterialVersionDto,
    _$LmsMaterialVersionDto,
  ];

  @override
  final String wireName = r'LmsMaterialVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMaterialVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'actor_authority_version';
    yield serializers.serialize(
      object.actorAuthorityVersion,
      specifiedType: const FullType(String),
    );
    yield r'audience_rule_version';
    yield serializers.serialize(
      object.audienceRuleVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMaterialVersionDto object, {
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
    required LmsMaterialVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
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
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
          break;
        case r'actor_authority_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorAuthorityVersion = valueDes;
          break;
        case r'audience_rule_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.audienceRuleVersion = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  LmsMaterialVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMaterialVersionDtoBuilder();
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

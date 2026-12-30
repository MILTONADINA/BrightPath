//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_examiner_rule_dto.g.dart';

/// PublishExaminerRuleDto
///
/// Properties:
/// * [programmeId]
/// * [version]
/// * [externalExaminerRequired] - Stated by the programme; no default
/// * [vivaRequired] - Stated by the programme; no default
@BuiltValue()
abstract class PublishExaminerRuleDto
    implements Built<PublishExaminerRuleDto, PublishExaminerRuleDtoBuilder> {
  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Stated by the programme; no default
  @BuiltValueField(wireName: r'external_examiner_required')
  bool get externalExaminerRequired;

  /// Stated by the programme; no default
  @BuiltValueField(wireName: r'viva_required')
  bool get vivaRequired;

  PublishExaminerRuleDto._();

  factory PublishExaminerRuleDto(
          [void updates(PublishExaminerRuleDtoBuilder b)]) =
      _$PublishExaminerRuleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishExaminerRuleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishExaminerRuleDto> get serializer =>
      _$PublishExaminerRuleDtoSerializer();
}

class _$PublishExaminerRuleDtoSerializer
    implements PrimitiveSerializer<PublishExaminerRuleDto> {
  @override
  final Iterable<Type> types = const [
    PublishExaminerRuleDto,
    _$PublishExaminerRuleDto
  ];

  @override
  final String wireName = r'PublishExaminerRuleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishExaminerRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'external_examiner_required';
    yield serializers.serialize(
      object.externalExaminerRequired,
      specifiedType: const FullType(bool),
    );
    yield r'viva_required';
    yield serializers.serialize(
      object.vivaRequired,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishExaminerRuleDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PublishExaminerRuleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'external_examiner_required':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.externalExaminerRequired = valueDes;
          break;
        case r'viva_required':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.vivaRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishExaminerRuleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishExaminerRuleDtoBuilder();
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

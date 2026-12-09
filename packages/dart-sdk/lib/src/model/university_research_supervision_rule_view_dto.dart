//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_supervision_rule_view_dto.g.dart';

/// UniversityResearchSupervisionRuleViewDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [capacity] - NULL: the programme has not decided a capacity
/// * [validFrom]
/// * [validTo]
@BuiltValue()
abstract class UniversityResearchSupervisionRuleViewDto
    implements
        Built<
          UniversityResearchSupervisionRuleViewDto,
          UniversityResearchSupervisionRuleViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// NULL: the programme has not decided a capacity
  @BuiltValueField(wireName: r'capacity')
  int? get capacity;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  UniversityResearchSupervisionRuleViewDto._();

  factory UniversityResearchSupervisionRuleViewDto([
    void updates(UniversityResearchSupervisionRuleViewDtoBuilder b),
  ]) = _$UniversityResearchSupervisionRuleViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchSupervisionRuleViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchSupervisionRuleViewDto> get serializer =>
      _$UniversityResearchSupervisionRuleViewDtoSerializer();
}

class _$UniversityResearchSupervisionRuleViewDtoSerializer
    implements PrimitiveSerializer<UniversityResearchSupervisionRuleViewDto> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchSupervisionRuleViewDto,
    _$UniversityResearchSupervisionRuleViewDto,
  ];

  @override
  final String wireName = r'UniversityResearchSupervisionRuleViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchSupervisionRuleViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'capacity';
    yield object.capacity == null
        ? null
        : serializers.serialize(
            object.capacity,
            specifiedType: const FullType.nullable(int),
          );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchSupervisionRuleViewDto object, {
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
    required UniversityResearchSupervisionRuleViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
        case r'valid_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchSupervisionRuleViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchSupervisionRuleViewDtoBuilder();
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

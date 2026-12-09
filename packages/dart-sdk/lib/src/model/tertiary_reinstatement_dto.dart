//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_reinstatement_dto.g.dart';

/// TertiaryReinstatementDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [effectiveFrom] - School-local date reinstatement takes effect (YYYY-MM-DD)
/// * [satisfiedPrerequisites] - Programme prerequisites the learner now satisfies
@BuiltValue()
abstract class TertiaryReinstatementDto
    implements
        Built<TertiaryReinstatementDto, TertiaryReinstatementDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School-local date reinstatement takes effect (YYYY-MM-DD)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Programme prerequisites the learner now satisfies
  @BuiltValueField(wireName: r'satisfied_prerequisites')
  BuiltList<String> get satisfiedPrerequisites;

  TertiaryReinstatementDto._();

  factory TertiaryReinstatementDto([
    void updates(TertiaryReinstatementDtoBuilder b),
  ]) = _$TertiaryReinstatementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryReinstatementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryReinstatementDto> get serializer =>
      _$TertiaryReinstatementDtoSerializer();
}

class _$TertiaryReinstatementDtoSerializer
    implements PrimitiveSerializer<TertiaryReinstatementDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryReinstatementDto,
    _$TertiaryReinstatementDto,
  ];

  @override
  final String wireName = r'TertiaryReinstatementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryReinstatementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'satisfied_prerequisites';
    yield serializers.serialize(
      object.satisfiedPrerequisites,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryReinstatementDto object, {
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
    required TertiaryReinstatementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'satisfied_prerequisites':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.satisfiedPrerequisites.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryReinstatementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryReinstatementDtoBuilder();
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

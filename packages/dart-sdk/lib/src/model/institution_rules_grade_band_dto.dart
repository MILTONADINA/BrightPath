//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_grade_band_dto.g.dart';

/// InstitutionRulesGradeBandDto
///
/// Properties:
/// * [label]
/// * [minimum] - Exact decimal string.
/// * [maximum] - Exact decimal string.
/// * [passing]
@BuiltValue()
abstract class InstitutionRulesGradeBandDto
    implements
        Built<
          InstitutionRulesGradeBandDto,
          InstitutionRulesGradeBandDtoBuilder
        > {
  @BuiltValueField(wireName: r'label')
  String get label;

  /// Exact decimal string.
  @BuiltValueField(wireName: r'minimum')
  String get minimum;

  /// Exact decimal string.
  @BuiltValueField(wireName: r'maximum')
  String get maximum;

  @BuiltValueField(wireName: r'passing')
  bool get passing;

  InstitutionRulesGradeBandDto._();

  factory InstitutionRulesGradeBandDto([
    void updates(InstitutionRulesGradeBandDtoBuilder b),
  ]) = _$InstitutionRulesGradeBandDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesGradeBandDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesGradeBandDto> get serializer =>
      _$InstitutionRulesGradeBandDtoSerializer();
}

class _$InstitutionRulesGradeBandDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesGradeBandDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesGradeBandDto,
    _$InstitutionRulesGradeBandDto,
  ];

  @override
  final String wireName = r'InstitutionRulesGradeBandDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesGradeBandDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'minimum';
    yield serializers.serialize(
      object.minimum,
      specifiedType: const FullType(String),
    );
    yield r'maximum';
    yield serializers.serialize(
      object.maximum,
      specifiedType: const FullType(String),
    );
    yield r'passing';
    yield serializers.serialize(
      object.passing,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesGradeBandDto object, {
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
    required InstitutionRulesGradeBandDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'minimum':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.minimum = valueDes;
          break;
        case r'maximum':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maximum = valueDes;
          break;
        case r'passing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passing = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesGradeBandDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesGradeBandDtoBuilder();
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

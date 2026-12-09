//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_credit_dto.g.dart';

/// InstitutionRulesCreditDto
///
/// Properties:
/// * [system]
/// * [totalRequired] - Exact decimal string.
/// * [unitLabel]
@BuiltValue()
abstract class InstitutionRulesCreditDto
    implements
        Built<InstitutionRulesCreditDto, InstitutionRulesCreditDtoBuilder> {
  @BuiltValueField(wireName: r'system')
  String? get system;

  /// Exact decimal string.
  @BuiltValueField(wireName: r'total_required')
  String? get totalRequired;

  @BuiltValueField(wireName: r'unit_label')
  String? get unitLabel;

  InstitutionRulesCreditDto._();

  factory InstitutionRulesCreditDto([
    void updates(InstitutionRulesCreditDtoBuilder b),
  ]) = _$InstitutionRulesCreditDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCreditDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCreditDto> get serializer =>
      _$InstitutionRulesCreditDtoSerializer();
}

class _$InstitutionRulesCreditDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCreditDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCreditDto,
    _$InstitutionRulesCreditDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCreditDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCreditDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.system != null) {
      yield r'system';
      yield serializers.serialize(
        object.system,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.totalRequired != null) {
      yield r'total_required';
      yield serializers.serialize(
        object.totalRequired,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.unitLabel != null) {
      yield r'unit_label';
      yield serializers.serialize(
        object.unitLabel,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCreditDto object, {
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
    required InstitutionRulesCreditDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'system':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.system = valueDes;
          break;
        case r'total_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.totalRequired = valueDes;
          break;
        case r'unit_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.unitLabel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesCreditDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCreditDtoBuilder();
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

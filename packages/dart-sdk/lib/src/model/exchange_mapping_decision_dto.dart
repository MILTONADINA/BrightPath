//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_mapping_decision_dto.g.dart';

/// ExchangeMappingDecisionDto
///
/// Properties:
/// * [sourceRef]
/// * [sourceVersion]
/// * [decision]
/// * [reviewRef]
/// * [reason]
/// * [effectiveTo] - Last effective day; required to revoke a published mapping
@BuiltValue()
abstract class ExchangeMappingDecisionDto
    implements
        Built<ExchangeMappingDecisionDto, ExchangeMappingDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  @BuiltValueField(wireName: r'decision')
  ExchangeMappingDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  reviewed,  revoked,  };

  @BuiltValueField(wireName: r'review_ref')
  String get reviewRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Last effective day; required to revoke a published mapping
  @BuiltValueField(wireName: r'effective_to')
  Date? get effectiveTo;

  ExchangeMappingDecisionDto._();

  factory ExchangeMappingDecisionDto(
          [void updates(ExchangeMappingDecisionDtoBuilder b)]) =
      _$ExchangeMappingDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeMappingDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeMappingDecisionDto> get serializer =>
      _$ExchangeMappingDecisionDtoSerializer();
}

class _$ExchangeMappingDecisionDtoSerializer
    implements PrimitiveSerializer<ExchangeMappingDecisionDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeMappingDecisionDto,
    _$ExchangeMappingDecisionDto
  ];

  @override
  final String wireName = r'ExchangeMappingDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeMappingDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(ExchangeMappingDecisionDtoDecisionEnum),
    );
    yield r'review_ref';
    yield serializers.serialize(
      object.reviewRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(Date),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeMappingDecisionDto object, {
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
    required ExchangeMappingDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ExchangeMappingDecisionDtoDecisionEnum),
          ) as ExchangeMappingDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'review_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reviewRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeMappingDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeMappingDecisionDtoBuilder();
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

class ExchangeMappingDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const ExchangeMappingDecisionDtoDecisionEnum reviewed =
      _$exchangeMappingDecisionDtoDecisionEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const ExchangeMappingDecisionDtoDecisionEnum revoked =
      _$exchangeMappingDecisionDtoDecisionEnum_revoked;

  static Serializer<ExchangeMappingDecisionDtoDecisionEnum> get serializer =>
      _$exchangeMappingDecisionDtoDecisionEnumSerializer;

  const ExchangeMappingDecisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<ExchangeMappingDecisionDtoDecisionEnum> get values =>
      _$exchangeMappingDecisionDtoDecisionEnumValues;
  static ExchangeMappingDecisionDtoDecisionEnum valueOf(String name) =>
      _$exchangeMappingDecisionDtoDecisionEnumValueOf(name);
}

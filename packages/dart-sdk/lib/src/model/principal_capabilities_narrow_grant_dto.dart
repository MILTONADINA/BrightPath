//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_narrow_grant_dto.g.dart';

/// PrincipalCapabilitiesNarrowGrantDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion] - Version the caller last read (compare-and-set)
/// * [reason]
/// * [operations]
/// * [purposes]
/// * [forbiddenPurposes]
/// * [effectiveTo]
/// * [effectiveAt] - Effective boundary; omitted or past means now
@BuiltValue()
abstract class PrincipalCapabilitiesNarrowGrantDto
    implements
        Built<
          PrincipalCapabilitiesNarrowGrantDto,
          PrincipalCapabilitiesNarrowGrantDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last read (compare-and-set)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'operations')
  BuiltList<String>? get operations;

  @BuiltValueField(wireName: r'purposes')
  BuiltList<String>? get purposes;

  @BuiltValueField(wireName: r'forbidden_purposes')
  BuiltList<String>? get forbiddenPurposes;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  /// Effective boundary; omitted or past means now
  @BuiltValueField(wireName: r'effective_at')
  DateTime? get effectiveAt;

  PrincipalCapabilitiesNarrowGrantDto._();

  factory PrincipalCapabilitiesNarrowGrantDto([
    void updates(PrincipalCapabilitiesNarrowGrantDtoBuilder b),
  ]) = _$PrincipalCapabilitiesNarrowGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalCapabilitiesNarrowGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesNarrowGrantDto> get serializer =>
      _$PrincipalCapabilitiesNarrowGrantDtoSerializer();
}

class _$PrincipalCapabilitiesNarrowGrantDtoSerializer
    implements PrimitiveSerializer<PrincipalCapabilitiesNarrowGrantDto> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesNarrowGrantDto,
    _$PrincipalCapabilitiesNarrowGrantDto,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesNarrowGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesNarrowGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.operations != null) {
      yield r'operations';
      yield serializers.serialize(
        object.operations,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.purposes != null) {
      yield r'purposes';
      yield serializers.serialize(
        object.purposes,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.forbiddenPurposes != null) {
      yield r'forbidden_purposes';
      yield serializers.serialize(
        object.forbiddenPurposes,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.effectiveAt != null) {
      yield r'effective_at';
      yield serializers.serialize(
        object.effectiveAt,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalCapabilitiesNarrowGrantDto object, {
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
    required PrincipalCapabilitiesNarrowGrantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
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
        case r'operations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.operations.replace(valueDes);
          break;
        case r'purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.purposes.replace(valueDes);
          break;
        case r'forbidden_purposes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.forbiddenPurposes.replace(valueDes);
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalCapabilitiesNarrowGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesNarrowGrantDtoBuilder();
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

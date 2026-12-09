//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reassign_case_dto.g.dart';

/// ReassignCaseDto
///
/// Properties:
/// * [fromPrincipalId] - Current assignee (stale base otherwise)
/// * [toPrincipalId] - New assignee, a school staff member
/// * [reasonCode] - Closed reason code
/// * [intentId] - Request intent
@BuiltValue()
abstract class ReassignCaseDto
    implements Built<ReassignCaseDto, ReassignCaseDtoBuilder> {
  /// Current assignee (stale base otherwise)
  @BuiltValueField(wireName: r'from_principal_id')
  String get fromPrincipalId;

  /// New assignee, a school staff member
  @BuiltValueField(wireName: r'to_principal_id')
  String get toPrincipalId;

  /// Closed reason code
  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  /// Request intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ReassignCaseDto._();

  factory ReassignCaseDto([void updates(ReassignCaseDtoBuilder b)]) =
      _$ReassignCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReassignCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReassignCaseDto> get serializer =>
      _$ReassignCaseDtoSerializer();
}

class _$ReassignCaseDtoSerializer
    implements PrimitiveSerializer<ReassignCaseDto> {
  @override
  final Iterable<Type> types = const [ReassignCaseDto, _$ReassignCaseDto];

  @override
  final String wireName = r'ReassignCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReassignCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'from_principal_id';
    yield serializers.serialize(
      object.fromPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'to_principal_id';
    yield serializers.serialize(
      object.toPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReassignCaseDto object, {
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
    required ReassignCaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'from_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromPrincipalId = valueDes;
          break;
        case r'to_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toPrincipalId = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReassignCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReassignCaseDtoBuilder();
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

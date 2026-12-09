//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'open_case_dto.g.dart';

/// OpenCaseDto
///
/// Properties:
/// * [assigneePrincipalId] - Staff principal assigned to the case
/// * [intentId] - Request intent
@BuiltValue()
abstract class OpenCaseDto implements Built<OpenCaseDto, OpenCaseDtoBuilder> {
  /// Staff principal assigned to the case
  @BuiltValueField(wireName: r'assignee_principal_id')
  String get assigneePrincipalId;

  /// Request intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  OpenCaseDto._();

  factory OpenCaseDto([void updates(OpenCaseDtoBuilder b)]) = _$OpenCaseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpenCaseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpenCaseDto> get serializer => _$OpenCaseDtoSerializer();
}

class _$OpenCaseDtoSerializer implements PrimitiveSerializer<OpenCaseDto> {
  @override
  final Iterable<Type> types = const [OpenCaseDto, _$OpenCaseDto];

  @override
  final String wireName = r'OpenCaseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpenCaseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assignee_principal_id';
    yield serializers.serialize(
      object.assigneePrincipalId,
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
    OpenCaseDto object, {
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
    required OpenCaseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assignee_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assigneePrincipalId = valueDes;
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
  OpenCaseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpenCaseDtoBuilder();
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

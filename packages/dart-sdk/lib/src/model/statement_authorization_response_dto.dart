//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'statement_authorization_response_dto.g.dart';

/// StatementAuthorizationResponseDto
///
/// Properties:
/// * [scope]
@BuiltValue()
abstract class StatementAuthorizationResponseDto
    implements
        Built<
          StatementAuthorizationResponseDto,
          StatementAuthorizationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'scope')
  StatementAuthorizationResponseDtoScopeEnum get scope;
  // enum scopeEnum {  tenant,  school,  };

  StatementAuthorizationResponseDto._();

  factory StatementAuthorizationResponseDto([
    void updates(StatementAuthorizationResponseDtoBuilder b),
  ]) = _$StatementAuthorizationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StatementAuthorizationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StatementAuthorizationResponseDto> get serializer =>
      _$StatementAuthorizationResponseDtoSerializer();
}

class _$StatementAuthorizationResponseDtoSerializer
    implements PrimitiveSerializer<StatementAuthorizationResponseDto> {
  @override
  final Iterable<Type> types = const [
    StatementAuthorizationResponseDto,
    _$StatementAuthorizationResponseDto,
  ];

  @override
  final String wireName = r'StatementAuthorizationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StatementAuthorizationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'scope';
    yield serializers.serialize(
      object.scope,
      specifiedType: const FullType(StatementAuthorizationResponseDtoScopeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StatementAuthorizationResponseDto object, {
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
    required StatementAuthorizationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StatementAuthorizationResponseDtoScopeEnum,
                    ),
                  )
                  as StatementAuthorizationResponseDtoScopeEnum;
          result.scope = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StatementAuthorizationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StatementAuthorizationResponseDtoBuilder();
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

class StatementAuthorizationResponseDtoScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'tenant')
  static const StatementAuthorizationResponseDtoScopeEnum tenant =
      _$statementAuthorizationResponseDtoScopeEnum_tenant;
  @BuiltValueEnumConst(wireName: r'school')
  static const StatementAuthorizationResponseDtoScopeEnum school =
      _$statementAuthorizationResponseDtoScopeEnum_school;

  static Serializer<StatementAuthorizationResponseDtoScopeEnum>
  get serializer => _$statementAuthorizationResponseDtoScopeEnumSerializer;

  const StatementAuthorizationResponseDtoScopeEnum._(String name) : super(name);

  static BuiltSet<StatementAuthorizationResponseDtoScopeEnum> get values =>
      _$statementAuthorizationResponseDtoScopeEnumValues;
  static StatementAuthorizationResponseDtoScopeEnum valueOf(String name) =>
      _$statementAuthorizationResponseDtoScopeEnumValueOf(name);
}

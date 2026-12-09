//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_rls_table_check_dto.g.dart';

/// ApiDtoErrorsRlsTableCheckDto
///
/// Properties:
/// * [table]
/// * [rlsEnabled]
/// * [policyPresent]
/// * [passed]
@BuiltValue()
abstract class ApiDtoErrorsRlsTableCheckDto
    implements
        Built<
          ApiDtoErrorsRlsTableCheckDto,
          ApiDtoErrorsRlsTableCheckDtoBuilder
        > {
  @BuiltValueField(wireName: r'table')
  String get table;

  @BuiltValueField(wireName: r'rlsEnabled')
  bool get rlsEnabled;

  @BuiltValueField(wireName: r'policyPresent')
  bool get policyPresent;

  @BuiltValueField(wireName: r'passed')
  bool get passed;

  ApiDtoErrorsRlsTableCheckDto._();

  factory ApiDtoErrorsRlsTableCheckDto([
    void updates(ApiDtoErrorsRlsTableCheckDtoBuilder b),
  ]) = _$ApiDtoErrorsRlsTableCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsRlsTableCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsRlsTableCheckDto> get serializer =>
      _$ApiDtoErrorsRlsTableCheckDtoSerializer();
}

class _$ApiDtoErrorsRlsTableCheckDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsRlsTableCheckDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsRlsTableCheckDto,
    _$ApiDtoErrorsRlsTableCheckDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsRlsTableCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsRlsTableCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'table';
    yield serializers.serialize(
      object.table,
      specifiedType: const FullType(String),
    );
    yield r'rlsEnabled';
    yield serializers.serialize(
      object.rlsEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'policyPresent';
    yield serializers.serialize(
      object.policyPresent,
      specifiedType: const FullType(bool),
    );
    yield r'passed';
    yield serializers.serialize(
      object.passed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsRlsTableCheckDto object, {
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
    required ApiDtoErrorsRlsTableCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'table':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.table = valueDes;
          break;
        case r'rlsEnabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.rlsEnabled = valueDes;
          break;
        case r'policyPresent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.policyPresent = valueDes;
          break;
        case r'passed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsRlsTableCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsRlsTableCheckDtoBuilder();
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

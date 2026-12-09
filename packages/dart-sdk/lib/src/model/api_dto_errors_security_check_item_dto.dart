//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/api_dto_errors_rls_table_check_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_dto_errors_security_check_item_dto.g.dart';

/// ApiDtoErrorsSecurityCheckItemDto
///
/// Properties:
/// * [name]
/// * [passed]
/// * [tables]
@BuiltValue()
abstract class ApiDtoErrorsSecurityCheckItemDto
    implements
        Built<
          ApiDtoErrorsSecurityCheckItemDto,
          ApiDtoErrorsSecurityCheckItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'passed')
  bool get passed;

  @BuiltValueField(wireName: r'tables')
  BuiltList<ApiDtoErrorsRlsTableCheckDto>? get tables;

  ApiDtoErrorsSecurityCheckItemDto._();

  factory ApiDtoErrorsSecurityCheckItemDto([
    void updates(ApiDtoErrorsSecurityCheckItemDtoBuilder b),
  ]) = _$ApiDtoErrorsSecurityCheckItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiDtoErrorsSecurityCheckItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiDtoErrorsSecurityCheckItemDto> get serializer =>
      _$ApiDtoErrorsSecurityCheckItemDtoSerializer();
}

class _$ApiDtoErrorsSecurityCheckItemDtoSerializer
    implements PrimitiveSerializer<ApiDtoErrorsSecurityCheckItemDto> {
  @override
  final Iterable<Type> types = const [
    ApiDtoErrorsSecurityCheckItemDto,
    _$ApiDtoErrorsSecurityCheckItemDto,
  ];

  @override
  final String wireName = r'ApiDtoErrorsSecurityCheckItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiDtoErrorsSecurityCheckItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'passed';
    yield serializers.serialize(
      object.passed,
      specifiedType: const FullType(bool),
    );
    if (object.tables != null) {
      yield r'tables';
      yield serializers.serialize(
        object.tables,
        specifiedType: const FullType(BuiltList, [
          FullType(ApiDtoErrorsRlsTableCheckDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiDtoErrorsSecurityCheckItemDto object, {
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
    required ApiDtoErrorsSecurityCheckItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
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
        case r'tables':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ApiDtoErrorsRlsTableCheckDto),
                    ]),
                  )
                  as BuiltList<ApiDtoErrorsRlsTableCheckDto>;
          result.tables.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiDtoErrorsSecurityCheckItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiDtoErrorsSecurityCheckItemDtoBuilder();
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

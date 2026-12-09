//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/employment_safeguarding_mine_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_controller_list_mine200_response.g.dart';

/// EmploymentSafeguardingControllerListMine200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EmploymentSafeguardingControllerListMine200Response
    implements
        Built<
          EmploymentSafeguardingControllerListMine200Response,
          EmploymentSafeguardingControllerListMine200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  EmploymentSafeguardingMinePageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EmploymentSafeguardingControllerListMine200Response._();

  factory EmploymentSafeguardingControllerListMine200Response([
    void updates(EmploymentSafeguardingControllerListMine200ResponseBuilder b),
  ]) = _$EmploymentSafeguardingControllerListMine200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    EmploymentSafeguardingControllerListMine200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingControllerListMine200Response>
  get serializer =>
      _$EmploymentSafeguardingControllerListMine200ResponseSerializer();
}

class _$EmploymentSafeguardingControllerListMine200ResponseSerializer
    implements
        PrimitiveSerializer<
          EmploymentSafeguardingControllerListMine200Response
        > {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingControllerListMine200Response,
    _$EmploymentSafeguardingControllerListMine200Response,
  ];

  @override
  final String wireName =
      r'EmploymentSafeguardingControllerListMine200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingControllerListMine200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(EmploymentSafeguardingMinePageDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentSafeguardingControllerListMine200Response object, {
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
    required EmploymentSafeguardingControllerListMine200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EmploymentSafeguardingMinePageDto,
                    ),
                  )
                  as EmploymentSafeguardingMinePageDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentSafeguardingControllerListMine200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingControllerListMine200ResponseBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/timetable_withdrawal_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_withdraw_controller_withdraw200_response.g.dart';

/// TimetableVersionWithdrawControllerWithdraw200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TimetableVersionWithdrawControllerWithdraw200Response
    implements
        Built<
          TimetableVersionWithdrawControllerWithdraw200Response,
          TimetableVersionWithdrawControllerWithdraw200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TimetableWithdrawalViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TimetableVersionWithdrawControllerWithdraw200Response._();

  factory TimetableVersionWithdrawControllerWithdraw200Response([
    void updates(
      TimetableVersionWithdrawControllerWithdraw200ResponseBuilder b,
    ),
  ]) = _$TimetableVersionWithdrawControllerWithdraw200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TimetableVersionWithdrawControllerWithdraw200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionWithdrawControllerWithdraw200Response>
  get serializer =>
      _$TimetableVersionWithdrawControllerWithdraw200ResponseSerializer();
}

class _$TimetableVersionWithdrawControllerWithdraw200ResponseSerializer
    implements
        PrimitiveSerializer<
          TimetableVersionWithdrawControllerWithdraw200Response
        > {
  @override
  final Iterable<Type> types = const [
    TimetableVersionWithdrawControllerWithdraw200Response,
    _$TimetableVersionWithdrawControllerWithdraw200Response,
  ];

  @override
  final String wireName =
      r'TimetableVersionWithdrawControllerWithdraw200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionWithdrawControllerWithdraw200Response object, {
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
      specifiedType: const FullType(TimetableWithdrawalViewDto),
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
    TimetableVersionWithdrawControllerWithdraw200Response object, {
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
    required TimetableVersionWithdrawControllerWithdraw200ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimetableWithdrawalViewDto),
          ) as TimetableWithdrawalViewDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  TimetableVersionWithdrawControllerWithdraw200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TimetableVersionWithdrawControllerWithdraw200ResponseBuilder();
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

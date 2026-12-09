//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/security_ops_legacy_visitor_log_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_visitors_controller_check_in201_response.g.dart';

/// SecurityVisitorsControllerCheckIn201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SecurityVisitorsControllerCheckIn201Response
    implements
        Built<
          SecurityVisitorsControllerCheckIn201Response,
          SecurityVisitorsControllerCheckIn201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SecurityOpsLegacyVisitorLogDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SecurityVisitorsControllerCheckIn201Response._();

  factory SecurityVisitorsControllerCheckIn201Response([
    void updates(SecurityVisitorsControllerCheckIn201ResponseBuilder b),
  ]) = _$SecurityVisitorsControllerCheckIn201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    SecurityVisitorsControllerCheckIn201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityVisitorsControllerCheckIn201Response>
  get serializer => _$SecurityVisitorsControllerCheckIn201ResponseSerializer();
}

class _$SecurityVisitorsControllerCheckIn201ResponseSerializer
    implements
        PrimitiveSerializer<SecurityVisitorsControllerCheckIn201Response> {
  @override
  final Iterable<Type> types = const [
    SecurityVisitorsControllerCheckIn201Response,
    _$SecurityVisitorsControllerCheckIn201Response,
  ];

  @override
  final String wireName = r'SecurityVisitorsControllerCheckIn201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityVisitorsControllerCheckIn201Response object, {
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
      specifiedType: const FullType(SecurityOpsLegacyVisitorLogDto),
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
    SecurityVisitorsControllerCheckIn201Response object, {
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
    required SecurityVisitorsControllerCheckIn201ResponseBuilder result,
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
                      SecurityOpsLegacyVisitorLogDto,
                    ),
                  )
                  as SecurityOpsLegacyVisitorLogDto;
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
  SecurityVisitorsControllerCheckIn201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityVisitorsControllerCheckIn201ResponseBuilder();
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

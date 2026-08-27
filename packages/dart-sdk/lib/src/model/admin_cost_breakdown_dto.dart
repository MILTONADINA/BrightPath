//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admin_cost_breakdown_dto.g.dart';

/// AdminCostBreakdownDto
///
/// Properties:
/// * [database]
/// * [storage]
/// * [api]
/// * [realtime]
@BuiltValue()
abstract class AdminCostBreakdownDto
    implements Built<AdminCostBreakdownDto, AdminCostBreakdownDtoBuilder> {
  @BuiltValueField(wireName: r'database')
  String get database;

  @BuiltValueField(wireName: r'storage')
  String get storage;

  @BuiltValueField(wireName: r'api')
  String get api;

  @BuiltValueField(wireName: r'realtime')
  String get realtime;

  AdminCostBreakdownDto._();

  factory AdminCostBreakdownDto([
    void updates(AdminCostBreakdownDtoBuilder b),
  ]) = _$AdminCostBreakdownDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdminCostBreakdownDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdminCostBreakdownDto> get serializer =>
      _$AdminCostBreakdownDtoSerializer();
}

class _$AdminCostBreakdownDtoSerializer
    implements PrimitiveSerializer<AdminCostBreakdownDto> {
  @override
  final Iterable<Type> types = const [
    AdminCostBreakdownDto,
    _$AdminCostBreakdownDto,
  ];

  @override
  final String wireName = r'AdminCostBreakdownDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdminCostBreakdownDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'database';
    yield serializers.serialize(
      object.database,
      specifiedType: const FullType(String),
    );
    yield r'storage';
    yield serializers.serialize(
      object.storage,
      specifiedType: const FullType(String),
    );
    yield r'api';
    yield serializers.serialize(
      object.api,
      specifiedType: const FullType(String),
    );
    yield r'realtime';
    yield serializers.serialize(
      object.realtime,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdminCostBreakdownDto object, {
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
    required AdminCostBreakdownDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'database':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.database = valueDes;
          break;
        case r'storage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.storage = valueDes;
          break;
        case r'api':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.api = valueDes;
          break;
        case r'realtime':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.realtime = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdminCostBreakdownDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdminCostBreakdownDtoBuilder();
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

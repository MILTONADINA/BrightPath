//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_feature_dto.g.dart';

/// BulkFeatureDto
///
/// Properties:
/// * [tenantIds] - Tenant ids to target
/// * [feature] - Feature flag key
/// * [enabled] - Whether to enable (true) or disable (false)
@BuiltValue()
abstract class BulkFeatureDto
    implements Built<BulkFeatureDto, BulkFeatureDtoBuilder> {
  /// Tenant ids to target
  @BuiltValueField(wireName: r'tenantIds')
  BuiltList<String> get tenantIds;

  /// Feature flag key
  @BuiltValueField(wireName: r'feature')
  String get feature;

  /// Whether to enable (true) or disable (false)
  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  BulkFeatureDto._();

  factory BulkFeatureDto([void updates(BulkFeatureDtoBuilder b)]) =
      _$BulkFeatureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkFeatureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkFeatureDto> get serializer =>
      _$BulkFeatureDtoSerializer();
}

class _$BulkFeatureDtoSerializer
    implements PrimitiveSerializer<BulkFeatureDto> {
  @override
  final Iterable<Type> types = const [BulkFeatureDto, _$BulkFeatureDto];

  @override
  final String wireName = r'BulkFeatureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkFeatureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenantIds';
    yield serializers.serialize(
      object.tenantIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'feature';
    yield serializers.serialize(
      object.feature,
      specifiedType: const FullType(String),
    );
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkFeatureDto object, {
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
    required BulkFeatureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenantIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.tenantIds.replace(valueDes);
          break;
        case r'feature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feature = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkFeatureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkFeatureDtoBuilder();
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

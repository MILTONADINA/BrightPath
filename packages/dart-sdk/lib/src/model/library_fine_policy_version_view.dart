//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_policy_version_view.g.dart';

/// LibraryFinePolicyVersionView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [version]
/// * [currency]
/// * [maxAmountPerSource] - Decimal(10,2) sent as a decimal string, never a JSON number
/// * [appealWindowDays]
/// * [lateAppealRule]
/// * [publishedBy]
/// * [publishedAt]
@BuiltValue()
abstract class LibraryFinePolicyVersionView
    implements
        Built<
          LibraryFinePolicyVersionView,
          LibraryFinePolicyVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Decimal(10,2) sent as a decimal string, never a JSON number
  @BuiltValueField(wireName: r'max_amount_per_source')
  String get maxAmountPerSource;

  @BuiltValueField(wireName: r'appeal_window_days')
  int get appealWindowDays;

  @BuiltValueField(wireName: r'late_appeal_rule')
  String get lateAppealRule;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime get publishedAt;

  LibraryFinePolicyVersionView._();

  factory LibraryFinePolicyVersionView([
    void updates(LibraryFinePolicyVersionViewBuilder b),
  ]) = _$LibraryFinePolicyVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFinePolicyVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFinePolicyVersionView> get serializer =>
      _$LibraryFinePolicyVersionViewSerializer();
}

class _$LibraryFinePolicyVersionViewSerializer
    implements PrimitiveSerializer<LibraryFinePolicyVersionView> {
  @override
  final Iterable<Type> types = const [
    LibraryFinePolicyVersionView,
    _$LibraryFinePolicyVersionView,
  ];

  @override
  final String wireName = r'LibraryFinePolicyVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFinePolicyVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'max_amount_per_source';
    yield serializers.serialize(
      object.maxAmountPerSource,
      specifiedType: const FullType(String),
    );
    yield r'appeal_window_days';
    yield serializers.serialize(
      object.appealWindowDays,
      specifiedType: const FullType(int),
    );
    yield r'late_appeal_rule';
    yield serializers.serialize(
      object.lateAppealRule,
      specifiedType: const FullType(String),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
      specifiedType: const FullType(String),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFinePolicyVersionView object, {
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
    required LibraryFinePolicyVersionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'max_amount_per_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maxAmountPerSource = valueDes;
          break;
        case r'appeal_window_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.appealWindowDays = valueDes;
          break;
        case r'late_appeal_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lateAppealRule = valueDes;
          break;
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedBy = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryFinePolicyVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFinePolicyVersionViewBuilder();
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
